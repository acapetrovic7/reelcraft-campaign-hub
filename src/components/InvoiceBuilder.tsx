import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { srLatn } from "date-fns/locale";
import { Eye, FileDown, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { CURRENCIES, belgradeToday, useRows, type Row } from "@/lib/crm";
import { downloadInvoicePdf, formatMoney, invoiceItems, invoiceTotals, previewInvoicePdf, type InvoiceItem } from "@/lib/invoice-pdf";

type Invoice = Row<"invoices">;
type Client = Row<"clients">;

const QUICK_ITEMS: { label: string; description: string; price?: (c?: Client) => number }[] = [
  { label: "Mesečni retainer", description: "Usluge digitalnog marketinga (Meta Ads) za {mesec}", price: (c) => Number(c?.monthly_fee ?? 0) },
  { label: "VSL reel", description: "Izrada VSL reel videa" },
  { label: "Static ad", description: "Izrada static oglasa" },
  { label: "Snimanje", description: "Snimanje sadržaja na lokaciji" },
  { label: "Setup naloga", description: "Podešavanje Business Manager-a, piksela i konverzija" },
];

const BILLING_KEYS = ["billing_name", "billing_address", "billing_city", "billing_pib", "billing_mb"] as const;
type Billing = Record<(typeof BILLING_KEYS)[number], string>;

const monthLabel = (iso: string) => format(parseISO(iso), "LLLL yyyy.", { locale: srLatn });
const field = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

export function InvoiceBuilder({ open, onOpenChange, invoice, defaultClientId }: { open: boolean; onOpenChange: (o: boolean) => void; invoice?: Invoice | undefined; defaultClientId?: string | undefined }) {
  const qc = useQueryClient();
  const clients = (useRows("clients").data ?? []).filter((c) => !c.archived || c.id === invoice?.client_id);
  const settings = (useRows("agency_settings").data ?? [])[0];
  const today = belgradeToday();

  const [clientId, setClientId] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [issueDate, setIssueDate] = useState(today);
  const [serviceDate, setServiceDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [currency, setCurrency] = useState("EUR");
  const [vatRate, setVatRate] = useState(0);
  const [status, setStatus] = useState("unpaid");
  const [number, setNumber] = useState("");
  const [note, setNote] = useState("");
  const [billing, setBilling] = useState<Billing>({ billing_name: "", billing_address: "", billing_city: "", billing_pib: "", billing_mb: "" });
  const [busy, setBusy] = useState(false);

  const client = clients.find((c) => c.id === clientId);

  useEffect(() => {
    if (!open) return;
    const due = Number(settings?.invoice_due_days ?? 7);
    if (invoice) {
      setClientId(invoice.client_id ?? "");
      setItems(invoiceItems(invoice));
      setIssueDate(invoice.issue_date ?? invoice.created_at.slice(0, 10));
      setServiceDate(invoice.service_date ?? invoice.issue_date ?? invoice.created_at.slice(0, 10));
      setDueDate(invoice.due_date ?? today);
      setCurrency(invoice.currency || "EUR");
      setVatRate(Number(invoice.vat_rate ?? 0));
      setStatus(invoice.status);
      setNumber(invoice.invoice_number ?? "");
      setNote(invoice.note ?? "");
    } else {
      setClientId(defaultClientId ?? "");
      setItems([]);
      setIssueDate(today);
      setServiceDate(today);
      setDueDate(format(addDays(parseISO(today), due), "yyyy-MM-dd"));
      setCurrency("EUR");
      setVatRate(Number(settings?.vat_rate ?? 0));
      setStatus("unpaid");
      setNumber("");
      setNote("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invoice?.id]);

  // Podaci kupca dolaze iz kartice klijenta; izmene se čuvaju nazad na klijenta.
  useEffect(() => {
    if (!client) return;
    setBilling({ billing_name: client.billing_name ?? client.name, billing_address: client.billing_address ?? "", billing_city: client.billing_city ?? "", billing_pib: client.billing_pib ?? "", billing_mb: client.billing_mb ?? "" });
    if (!invoice && items.length === 0 && Number(client.monthly_fee) > 0) addQuick(0, client);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const totals = useMemo(() => invoiceTotals(items, vatRate), [items, vatRate]);
  const money = (n: number) => formatMoney(n, currency);

  function addQuick(idx: number, c = client) {
    const q = QUICK_ITEMS[idx]!;
    setItems((list) => [...list, { description: q.description.replace("{mesec}", monthLabel(serviceDate)), quantity: 1, unit_price: q.price?.(c) ?? 0 }]);
  }
  const setItem = (i: number, patch: Partial<InvoiceItem>) => setItems((list) => list.map((it, j) => (j === i ? { ...it, ...patch } : it)));

  const draftInvoice = (num: string | null) => ({
    invoice_number: num, description: items[0]?.description ?? "Faktura", amount: totals.total, currency, status,
    issue_date: issueDate, service_date: serviceDate, due_date: dueDate, created_at: issueDate, vat_rate: vatRate, note, items,
  });
  const buyer = () => ({ ...billing, name: client?.name ?? billing.billing_name, email: client?.email ?? null });

  const validate = () => {
    if (!clientId) { toast.error("Izaberite klijenta."); return false; }
    const clean = items.filter((i) => i.description.trim());
    if (!clean.length) { toast.error("Dodajte bar jednu stavku."); return false; }
    if (clean.some((i) => i.quantity <= 0)) { toast.error("Količina mora biti veća od nule."); return false; }
    return true;
  };

  const save = async (download: boolean) => {
    if (!validate()) return;
    setBusy(true);
    try {
      const clean = items.filter((i) => i.description.trim());
      const values = {
        client_id: clientId, items: clean, description: clean.length === 1 ? clean[0]!.description : `${clean[0]!.description} i još ${clean.length - 1}`,
        amount: totals.total, currency, vat_rate: vatRate, issue_date: issueDate, service_date: serviceDate, due_date: dueDate,
        status, note: note.trim() || null, invoice_number: number.trim() || null,
        ...(status === "paid" && !invoice?.paid_date ? { paid_date: today } : {}),
      };
      const q = invoice ? supabase.from("invoices").update(values).eq("id", invoice.id).select().single() : supabase.from("invoices").insert(values).select().single();
      const { data, error } = await q;
      if (error) throw error;
      if (client && BILLING_KEYS.some((k) => (billing[k] || null) !== (client[k] || null) && !(k === "billing_name" && billing[k] === client.name && !client[k]))) {
        await supabase.from("clients").update(Object.fromEntries(BILLING_KEYS.map((k) => [k, billing[k].trim() || null])) as Partial<Billing>).eq("id", client.id);
        qc.invalidateQueries({ queryKey: ["clients"] });
      }
      qc.invalidateQueries({ queryKey: ["invoices"] });
      toast.success(invoice ? "Faktura sačuvana" : `Faktura ${data.invoice_number ?? ""} napravljena`);
      if (download) await downloadInvoicePdf({ invoice: data, buyer: buyer(), issuer: settings ?? {} });
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Čuvanje nije uspelo");
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    if (!validate()) return;
    try { await previewInvoicePdf({ invoice: draftInvoice(number || invoice?.invoice_number || null), buyer: buyer(), issuer: settings ?? {} }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "PDF nije napravljen"); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{invoice ? `Faktura ${invoice.invoice_number ?? ""}` : "Nova faktura"}</DialogTitle></DialogHeader>
        {!settings?.company_name && <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-warning">Podaci tvoje firme (naziv, PIB, račun) još nisu uneti, pa ih PDF neće imati. Unesi ih preko dugmeta „Podaci firme“ na stranici Fakture.</p>}

        <div className="grid gap-5">
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="inv-client">Klijent</Label>
              <select id="inv-client" className={field} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">— izaberite —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            {client && <>
              <div className="sm:col-span-2"><Label htmlFor="b-name">Naziv kupca na fakturi</Label><Input id="b-name" value={billing.billing_name} onChange={(e) => setBilling({ ...billing, billing_name: e.target.value })} /></div>
              <div><Label htmlFor="b-addr">Adresa</Label><Input id="b-addr" value={billing.billing_address} onChange={(e) => setBilling({ ...billing, billing_address: e.target.value })} /></div>
              <div><Label htmlFor="b-city">Mesto</Label><Input id="b-city" value={billing.billing_city} onChange={(e) => setBilling({ ...billing, billing_city: e.target.value })} /></div>
              <div><Label htmlFor="b-pib">PIB</Label><Input id="b-pib" value={billing.billing_pib} onChange={(e) => setBilling({ ...billing, billing_pib: e.target.value })} /></div>
              <div><Label htmlFor="b-mb">Matični broj</Label><Input id="b-mb" value={billing.billing_mb} onChange={(e) => setBilling({ ...billing, billing_mb: e.target.value })} /></div>
            </>}
          </section>

          <section>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">Stavke</span>
              {QUICK_ITEMS.map((q, i) => <button key={q.label} type="button" onClick={() => addQuick(i)} className="rounded-full bg-secondary px-3 py-1 text-xs hover:bg-accent">+ {q.label}</button>)}
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_70px_110px_36px] items-center gap-2">
                  <Input aria-label="Opis stavke" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Opis usluge" />
                  <Input aria-label="Količina" type="number" min={0} step="any" value={it.quantity} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} />
                  <Input aria-label="Cena po jedinici" type="number" min={0} step="any" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Ukloni stavku" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              <Button type="button" variant="ghost" size="sm" onClick={() => setItems([...items, { description: "", quantity: 1, unit_price: 0 }])}><Plus className="h-4 w-4" /> Prazna stavka</Button>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><Label htmlFor="i-issue">Datum izdavanja</Label><Input id="i-issue" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
            <div><Label htmlFor="i-service">Datum prometa</Label><Input id="i-service" type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} /></div>
            <div><Label htmlFor="i-due">Rok plaćanja</Label><Input id="i-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
            <div><Label htmlFor="i-num">Broj (prazno = auto)</Label><Input id="i-num" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="GGGG-NNN" /></div>
            <div><Label htmlFor="i-cur">Valuta</Label><select id="i-cur" className={field} value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
            <div><Label htmlFor="i-vat">PDV (%)</Label><Input id="i-vat" type="number" min={0} step="any" value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))} /></div>
            <div className="col-span-2"><Label htmlFor="i-status">Status</Label><select id="i-status" className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Nacrt (predračun)</option><option value="unpaid">Izdata, čeka uplatu</option><option value="paid">Plaćena</option>{invoice && <option value="cancelled">Otkazana</option>}
            </select></div>
            <div className="col-span-2 sm:col-span-4"><Label htmlFor="i-note">Napomena na fakturi</Label><Textarea id="i-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          </section>

          <div className="flex flex-col gap-4 rounded-2xl bg-secondary p-4 sm:flex-row sm:items-end sm:justify-between">
            <dl className="space-y-1 text-sm">
              <div className="flex gap-6"><dt className="w-24 text-muted-foreground">Osnovica</dt><dd className="tabular-nums">{money(totals.subtotal)}</dd></div>
              {vatRate > 0 && <div className="flex gap-6"><dt className="w-24 text-muted-foreground">PDV {vatRate}%</dt><dd className="tabular-nums">{money(totals.vat)}</dd></div>}
              <div className="flex gap-6 text-base font-semibold"><dt className="w-24">Ukupno</dt><dd className="tabular-nums">{money(totals.total)}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" onClick={preview}><Eye className="h-4 w-4" /> Pregled PDF</Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => save(false)}>Sačuvaj</Button>
              <Button type="button" disabled={busy} onClick={() => save(true)}><FileDown className="h-4 w-4" /> Sačuvaj i preuzmi PDF</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
