import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/PageHeader";
import { DataTable } from "@/components/DataTable";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { campaignFields, reportFields } from "@/lib/fields";
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_STATUSES, campaignMetrics, eur, fmtDate, labelOf, useRemove, useRows } from "@/lib/crm";

import { reportTotals, reportsInPeriod } from "@/lib/operations";

export const Route = createFileRoute("/_authenticated/kampanje")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Kampanje — AdDesk CRM" },
      { name: "description", content: "Meta Ads kampanje sa ROAS, CPL i CPA po klijentu." },
      { property: "og:title", content: "Kampanje — AdDesk CRM" },
      { property: "og:description", content: "Meta Ads kampanje sa ROAS, CPL i CPA po klijentu." },
    ],
  }),
  component: Campaigns,
});

function Campaigns() {
  const { data = [] } = useRows("campaigns");
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("campaigns");
  const dlg = useDialog(), reportDlg = useDialog();
  const reports = useRows("campaign_reports").data ?? [];
  const removeReport = useRemove("campaign_reports");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [campaign, setCampaign] = useState("");
  const [objective, setObjective] = useState("sales");
  const filtered = reportsInPeriod(reports, from, to).filter((r) => (!campaign || r.campaign_id === campaign) && data.find((c) => c.id === r.campaign_id)?.objective === objective);
  const totals = reportTotals(filtered);
  const metrics = campaignMetrics(totals);
  return (
    <div>
      <PageHeader
        title="Kampanje"
        subtitle="Meta Ads rezultati po klijentu."
        action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => reportDlg.create({ campaign_id: campaign, data_source: "Ručni unos" })}><Plus /> Novi izveštaj</Button><Button onClick={() => dlg.create()}><Plus /> Nova kampanja</Button></div>}
      />
      <section className="dashboard-section mb-6">
        <h2 className="mb-3 text-sm font-medium">Rezultati po izveštajnom periodu</h2>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="text-xs">Od <input aria-label="Period od" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2" /></label>
          <label className="text-xs">Do <input aria-label="Period do" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2" /></label>
          <select aria-label="Kampanja za izveštaje" value={campaign} onChange={(e) => setCampaign(e.target.value)} className="h-9 max-w-full rounded-md border border-input bg-background px-2 text-sm"><option value="">Sve kampanje izabranog cilja</option>{data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select aria-label="Cilj izveštaja" value={objective} onChange={(e) => setObjective(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">{CAMPAIGN_OBJECTIVES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">Obuhvat: {labelOf(CAMPAIGN_OBJECTIVES, objective)} · samo celi izveštaji unutar izabranih datuma · bez istorijskih iznosa.</p>
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Potrošnja" value={eur(totals.spend)} />
          {objective === "sales" ? <><Stat label="Prihod" value={eur(totals.revenue)} /><Stat label="Kupovine / CPA" value={`${totals.purchases} / ${metrics.cpa == null ? "—" : eur(metrics.cpa)}`} /><Stat label="ROAS" value={metrics.roas == null ? "—" : `${metrics.roas.toFixed(2)}x`} /></> : objective === "leads" ? <><Stat label="Leadovi / CPL" value={`${totals.leads} / ${metrics.cpl == null ? "—" : eur(metrics.cpl)}`} /><Stat label="Kvalifikovani / pozivi" value={`${totals.qualified_leads} / ${totals.booked_calls}`} /><Stat label="Prodaje" value={totals.sales} /></> : null}
        </div>
        <DataTable rows={filtered} onEdit={reportDlg.edit} onDelete={(r) => removeReport.mutate(r.id)} empty="Nema izveštaja za ovaj period i cilj. Dodaj novi izveštaj." cols={[
          { label: "Kampanja", cell: (r) => data.find((c) => c.id === r.campaign_id)?.name ?? "Dopuniti klijenta" },
          { label: "Period", cell: (r) => `${r.period_from} — ${r.period_to}` },
          { label: "Potrošnja", cell: (r) => eur(r.spend) },
          { label: "Prihod", cell: (r) => eur(r.revenue) },
          { label: "Kupovine", cell: (r) => r.purchases },
          { label: "Leadovi", cell: (r) => r.leads },
          { label: "Kvalifikovani", cell: (r) => r.qualified_leads },
          { label: "Pozivi", cell: (r) => r.booked_calls },
          { label: "Prodaje", cell: (r) => r.sales },
          { label: "Izvor / ažurirano", cell: (r) => `${r.data_source} · ${new Date(r.updated_at).toLocaleString("sr-RS", { timeZone: "Europe/Belgrade" })}` },
        ]} />
      </section>
      <h2 className="mb-3 text-sm font-medium">Kampanje · istorijski iznosi bez poznatog perioda</h2>
      <DataTable
        rows={data}
        empty="Još nema kampanja."
        onEdit={dlg.edit}
        onDelete={(r) => remove.mutate(r.id)}
        cols={[
          { label: "Kampanja", cell: (r) => <span className="font-medium">{r.name}</span> },
          { label: "Klijent", cell: (r) => clients.find((c) => c.id === r.client_id)?.name ?? "Dopuniti klijenta" },
          { label: "Cilj", cell: (r) => labelOf(CAMPAIGN_OBJECTIVES, r.objective) },
          { label: "Status", cell: (r) => labelOf(CAMPAIGN_STATUSES, r.status) },
          { label: "Potrošeno", right: true, cell: (r) => eur(r.spend) },
          { label: "ROAS", right: true, cell: (r) => { const m = campaignMetrics(r).roas; return m != null ? <span className="text-primary">{m.toFixed(2)}x</span> : "—"; } },
          { label: "CPA", right: true, cell: (r) => { const m = campaignMetrics(r).cpa; return m != null ? eur(m) : "—"; } },
          { label: "CPL", right: true, cell: (r) => { const m = campaignMetrics(r).cpl; return m != null ? eur(m) : "—"; } },
        ]}
      />
      <RecordDialog table="campaign_reports" title="izveštaj kampanje" fields={reportFields} {...reportDlg} />
      <RecordDialog table="campaigns" title="kampanja" fields={campaignFields} {...dlg} />
    </div>
  );
}
