import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, FileDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/PageHeader";
import { DataTable } from "@/components/DataTable";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { companyFields } from "@/lib/fields";
import { InvoiceBuilder } from "@/components/InvoiceBuilder";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import { INVOICE_STATUSES, belgradeToday, eur, fmtDate, isOverdue, labelOf, money, useRemove, useRows, useBillRetainers, useSave, type Row } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/fakture")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Fakture — AdDesk CRM" },
      { name: "description", content: "Praćenje faktura, retainera i plaćanja klijenata." },
      { property: "og:title", content: "Fakture — AdDesk CRM" },
      { property: "og:description", content: "Praćenje faktura, retainera i plaćanja klijenata." },
    ],
  }),
  component: Invoices,
});

function Invoices() {
  const { data = [] } = useRows("invoices");
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("invoices");
  const billing = useBillRetainers();
  const save = useSave("invoices");
  const settings = (useRows("agency_settings").data ?? [])[0];
  const company = useDialog();
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editing, setEditing] = useState<Row<"invoices"> | undefined>();
  const open = (r?: Row<"invoices">) => { setEditing(r); setBuilderOpen(true); };
  const pdf = async (r: Row<"invoices">) => {
    const c = clients.find((x) => x.id === r.client_id);
    if (!c) { toast.error("Faktura nema klijenta."); return; }
    try { await downloadInvoicePdf({ invoice: r, buyer: c, issuer: settings ?? {} }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "PDF nije napravljen"); }
  };
  // Zbirovi su u EUR; fakture u drugoj valuti se prikazuju posebno.
  const eurRows = data.filter((i) => (i.currency ?? "EUR") === "EUR");
  const other = data.filter((i) => (i.currency ?? "EUR") !== "EUR" && i.status === "unpaid");
  const sum = (s: string) => eurRows.filter((i) => i.status === s).reduce((a, i) => a + Number(i.amount), 0);
  const overdue = eurRows.filter((i) => i.status === "unpaid" && isOverdue(i.due_date));

  return (
    <div>
      <PageHeader
        title="Fakture"
        subtitle="Napravi fakturu, preuzmi PDF i prati naplatu. Retaineri se fakturišu automatski 1. u mesecu (ako je cron uključen)."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" disabled={billing.isPending} onClick={() => billing.mutate()}>Fakturiši retainere za ovaj mesec</Button>
            <Button variant="secondary" onClick={() => (settings ? company.edit({ ...settings }) : company.create({ hourly_cost: 15, target_margin_pct: 40, invoice_due_days: 7, vat_rate: 0, invoice_note: "Obveznik nije u sistemu PDV-a." }))}><Building2 className="h-4 w-4" /> Podaci firme</Button>
            <Button onClick={() => open()}><Plus className="h-4 w-4" /> Nova faktura</Button>
          </div>
        }
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Neplaćeno" value={eur(sum("unpaid"))} hint={other.length ? `+ ${other.map((i) => money(i.amount, i.currency)).join(", ")} u drugim valutama` : undefined} />
        <Stat label="Kasni" value={eur(overdue.reduce((a, i) => a + Number(i.amount), 0))} hint={`${overdue.length} faktura`} />
        <Stat label="Naplaćeno" value={eur(sum("paid"))} />
      </div>
      <DataTable
        rows={data}
        empty="Još nema faktura."
        onEdit={(r) => open(r)}
        onDelete={(r) => remove.mutate(r.id)}
        cols={[
          { label: "Broj", cell: (r) => <span className="tabular-nums text-muted-foreground">{r.invoice_number ?? "—"}</span> },
          { label: "Opis", cell: (r) => <span className="font-medium">{r.description}</span> },
          { label: "Klijent", cell: (r) => clients.find((c) => c.id === r.client_id)?.name ?? "Dopuniti klijenta" },
          { label: "Rok", cell: (r) => <span className={r.status === "unpaid" && isOverdue(r.due_date) ? "text-destructive" : ""}>{fmtDate(r.due_date)}</span> },
          {
            label: "Status",
            cell: (r) =>
              r.status === "unpaid" ? (
                <Button variant="outline" size="sm"
                  onClick={(e) => { e.stopPropagation(); save.mutate({ id: r.id, values: { status: "paid", paid_date: belgradeToday() } }); }}
                >
                  Označi plaćeno
                </Button>
              ) : (
                <span className={r.status === "paid" ? "text-success" : r.status === "cancelled" ? "text-muted-foreground line-through" : "text-muted-foreground"}>{labelOf(INVOICE_STATUSES, r.status)}{r.paid_date ? ` · ${fmtDate(r.paid_date)}` : ""}</span>
              ),
          },
          { label: "Iznos", right: true, cell: (r) => money(r.amount, r.currency) },
          { label: "PDF", right: true, cell: (r) => <Button variant="ghost" size="icon" aria-label={`Preuzmi PDF ${r.invoice_number ?? ""}`} onClick={(e) => { e.stopPropagation(); void pdf(r); }}><FileDown className="h-4 w-4" /></Button> },
        ]}
      />
      <InvoiceBuilder open={builderOpen} onOpenChange={setBuilderOpen} invoice={editing} />
      <RecordDialog table="agency_settings" title="podaci firme za fakture" fields={companyFields} {...company} />
    </div>
  );
}
