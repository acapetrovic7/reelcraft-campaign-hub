import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Globe, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { belgradeToday, useRows, type Row } from "@/lib/crm";
import { lastMonths, monthlyReport, monthTitle } from "@/lib/report";
import { ReportView } from "@/components/ReportView";

/** Portal za klijenta + mesečni izveštaj koji se objavljuje u portalu. */
export function ClientPortal({ client }: { client: Row<"clients"> }) {
  const qc = useQueryClient();
  const creatives = useRows("creatives").data ?? [];
  const campaigns = useRows("campaigns").data ?? [];
  const reports = useRows("campaign_reports").data ?? [];
  const months = useRows("client_months").data ?? [];
  const [busy, setBusy] = useState(false);
  const today = belgradeToday();
  const options = lastMonths(today, 6);
  const [month, setMonth] = useState(options[1] ?? options[0]!);
  const note = months.find((m) => m.client_id === client.id && m.month.slice(0, 7) === month);
  const [summary, setSummary] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [published, setPublished] = useState(false);

  useEffect(() => {
    setSummary(note?.report_summary ?? "");
    setNextSteps(note?.report_next_steps ?? "");
    setPublished(note?.report_published ?? false);
  }, [note?.id, note?.report_summary, note?.report_next_steps, note?.report_published, month]);

  const report = useMemo(() => monthlyReport(month, { client, creatives, campaigns, reports, months: [{ month: `${month}-01`, report_summary: summary, report_next_steps: nextSteps, report_published: published }] }), [month, client, creatives, campaigns, reports, summary, nextSteps, published]);
  const link = client.portal_token && typeof window !== "undefined" ? `${window.location.origin}/portal/${client.portal_token}` : "";
  const pendingApproval = creatives.filter((c) => c.client_id === client.id && c.approval_status === "sent").length;

  const updateClient = async (values: { portal_enabled?: boolean; portal_token?: string }) => {
    setBusy(true);
    const { error } = await supabase.from("clients").update(values).eq("id", client.id);
    setBusy(false);
    if (error) { toast.error(error.message); return false; }
    await qc.invalidateQueries({ queryKey: ["clients"] });
    return true;
  };
  const toggle = async (on: boolean) => {
    if (await updateClient(on && !client.portal_token ? { portal_enabled: true, portal_token: crypto.randomUUID() } : { portal_enabled: on })) toast.success(on ? "Portal je uključen" : "Portal je isključen");
  };
  const rotate = async () => {
    if (!confirm("Napraviti novi link? Stari link prestaje da radi.")) return;
    if (await updateClient({ portal_token: crypto.randomUUID() })) toast.success("Napravljen je novi link");
  };
  const copy = async () => { await navigator.clipboard.writeText(link); toast.success("Link je kopiran"); };

  const saveReport = async () => {
    setBusy(true);
    const { error } = await supabase.from("client_months").upsert(
      { client_id: client.id, month: `${month}-01`, report_summary: summary.trim() || null, report_next_steps: nextSteps.trim() || null, report_published: published },
      { onConflict: "client_id,month" },
    );
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["client_months"] });
    toast.success(published ? "Izveštaj je objavljen u portalu" : "Izveštaj je sačuvan (nije objavljen)");
  };

  return (
    <section className="dashboard-section mt-8" aria-label="Portal i izveštaj">
      <div className="rounded-3xl bg-secondary p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-sm"><Globe className="h-5 w-5" /></span>
            <div><h2 className="font-medium">Portal za klijenta</h2><p className="text-sm text-muted-foreground">Klijent odobrava kreative, vidi izveštaje i preuzima fakture, bez prijave.</p></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={client.portal_enabled} disabled={busy} onCheckedChange={toggle} aria-label="Uključi portal" />{client.portal_enabled ? "Uključen" : "Isključen"}</label>
        </div>
        {client.portal_enabled && link && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-full bg-card px-4 py-2.5 text-sm">{link}</code>
            <Button variant="secondary" className="rounded-full" onClick={copy}><Copy className="h-4 w-4" />Kopiraj</Button>
            <Button variant="ghost" className="rounded-full" asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Otvori</a></Button>
            <Button variant="ghost" size="icon" className="rounded-full" disabled={busy} onClick={rotate} aria-label="Napravi novi link"><RefreshCw className="h-4 w-4" /></Button>
          </div>
        )}
        {client.portal_enabled && <p className="mt-3 text-xs text-muted-foreground">Svako ko ima link vidi ovaj portal. Pošalji ga samo klijentu; ako procuri, napravi novi. {pendingApproval > 0 && `Trenutno ${pendingApproval} kreativa čeka odobrenje.`}</p>}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">Mesečni izveštaj</h2>
        <select aria-label="Mesec izveštaja" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-full border bg-background px-4 text-sm capitalize">
          {options.map((m) => <option key={m} value={m}>{monthTitle(m)}{months.some((x) => x.client_id === client.id && x.month.slice(0, 7) === m && x.report_published) ? " · objavljen" : ""}</option>)}
        </select>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div><Label htmlFor="rep-sum">Šta smo uradili i šta smo naučili</Label><Textarea id="rep-sum" rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Npr. testirali smo 3 nova hooka; problem-rešenje hook je spustio CPA za 22%…" /></div>
        <div><Label htmlFor="rep-next">Plan za sledeći mesec</Label><Textarea id="rep-next" rows={5} value={nextSteps} onChange={(e) => setNextSteps(e.target.value)} placeholder="Npr. skaliramo pobednički VSL, snimamo 2 nova UGC videa…" /></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm"><Switch checked={published} onCheckedChange={setPublished} aria-label="Objavi u portalu" />Objavi u portalu{!client.portal_enabled && published ? " (portal je isključen)" : ""}</label>
        <Button className="rounded-full" disabled={busy} onClick={saveReport}>Sačuvaj izveštaj</Button>
      </div>
      <details className="mt-5 rounded-2xl border p-4">
        <summary className="cursor-pointer text-sm font-medium">Pregled kako klijent vidi izveštaj</summary>
        <div className="mt-5"><ReportView report={report} businessType={client.business_type} /></div>
      </details>
    </section>
  );
}
