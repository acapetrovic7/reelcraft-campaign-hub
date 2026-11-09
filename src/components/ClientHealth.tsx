import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { belgradeToday, eur, fmtDate, useRows } from "@/lib/crm";
import { reportTotals } from "@/lib/operations";
import { HEALTH_LABEL, clientHealth, deliveryLagging, kpiActual, monthlyDelivery, profitability, type Health } from "@/lib/health";

const DOT: Record<Health, string> = { red: "bg-destructive", yellow: "bg-warning", green: "bg-success", missing: "bg-muted-foreground" };

export function ClientHealthBlock() {
  const clients = useRows("clients").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const invoices = useRows("invoices").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const campaigns = useRows("campaigns").data ?? [];
  const reports = useRows("campaign_reports").data ?? [];
  const events = useRows("calendar_events").data ?? [];
  const months = useRows("client_months").data ?? [];
  const [filter, setFilter] = useState<Health | "all">("all");
  const [person, setPerson] = useState("");
  const today = belgradeToday();
  const month = today.slice(0, 7);

  const rows = clients.filter((c) => c.stage === "active" && !c.archived).map((c) => {
    const m = months.find((x) => x.client_id === c.id && x.month.slice(0, 7) === month);
    const delivery = monthlyDelivery(c, month, { creatives, campaigns, reports, events, extraDelivered: m?.extra_delivered });
    const h = clientHealth({ client: c, tasks, invoices, creatives, campaigns, reports, lagging: deliveryLagging(delivery.lines, today), today });
    const campIds = new Set(campaigns.filter((x) => x.client_id === c.id).map((x) => x.id));
    const tot = reportTotals(reports.filter((r) => campIds.has(r.campaign_id) && r.period_from.slice(0, 7) === month));
    const kpi = kpiActual(c.primary_kpi, tot);
    const inv = invoices.filter((i) => i.client_id === c.id && (i.retainer_month ?? i.created_at).slice(0, 7) === month);
    const invStatus = inv.length === 0 ? "Nema fakture" : inv.every((i) => i.status === "paid") ? "Plaćena" : inv.some((i) => i.status === "unpaid" && i.due_date && i.due_date < today) ? "Dospela" : "Neplaćena";
    return { c, h, tot, kpi, invStatus, m, profit: profitability(Number(c.monthly_fee), m) };
  });
  const people = [...new Set(rows.map((r) => r.c.responsible_person).filter(Boolean))] as string[];
  const shown = rows.filter((r) => (filter === "all" || r.h.status === filter) && (!person || r.c.responsible_person === person));
  const planned = rows.reduce((s, r) => s + Number(r.m?.planned_hours ?? 0), 0);
  const actual = rows.reduce((s, r) => s + Number(r.m?.actual_hours ?? 0), 0);
  const over = rows.filter((r) => r.m && Number(r.m.actual_hours) > Number(r.m.planned_hours));

  return (
    <section className="dashboard-section mb-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Stanje klijenata</h2>
        <div className="flex flex-wrap items-center gap-1">
          {(["all", "red", "yellow", "green", "missing"] as const).map((f) => (
            <Button key={f} size="sm" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>
              {f === "all" ? "Svi" : HEALTH_LABEL[f]} <span className="text-muted-foreground">{f === "all" ? rows.length : rows.filter((r) => r.h.status === f).length}</span>
            </Button>
          ))}
          <select aria-label="Odgovorna osoba" value={person} onChange={(e) => setPerson(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">Sve osobe</option>{people.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">Nema aktivnih klijenata. Kad lead pređe u fazu „Aktivan klijent", ovde vidiš njegovo stanje. <Link to="/leadovi" className="text-primary">Otvori leadove</Link></p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              {["Klijent", "Status i razlog", "Odgovoran", "Sledeći korak", "Kasni", "Odobrenje", "KPI", "Potrošnja / budžet", "Faktura"].map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {shown.map(({ c, h, tot, kpi, invStatus }) => (
                <tr key={c.id} className="border-b align-top last:border-0">
                  <td className="px-2 py-2"><Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">{c.name}</Link></td>
                  <td className="px-2 py-2"><span className="flex items-center gap-1.5 font-medium"><span className={`h-2 w-2 rounded-full ${DOT[h.status]}`} />{HEALTH_LABEL[h.status]}</span><span className="text-xs text-muted-foreground">{h.reasons.join(" · ")}</span></td>
                  <td className="px-2 py-2 text-xs">{c.responsible_person || "—"}</td>
                  <td className="px-2 py-2 text-xs">{c.next_step || "—"}<div className="text-muted-foreground">{fmtDate(c.next_contact_date)}</div></td>
                  <td className="px-2 py-2">{h.lateTasks ? <Link to="/zadaci" className="text-destructive">{h.lateTasks}</Link> : 0}</td>
                  <td className="px-2 py-2">{h.review ? <Link to="/kreative" className="text-warning">{h.review}</Link> : 0}</td>
                  <td className="px-2 py-2 text-xs">{c.primary_kpi ? `${c.primary_kpi}: ${kpi == null ? "—" : Number(kpi.toFixed(2))} / ${c.kpi_target ?? "—"}` : "—"}</td>
                  <td className="px-2 py-2 text-xs tabular-nums">{eur(tot.spend)} / {Number(c.ad_budget) > 0 ? eur(c.ad_budget) : "—"}</td>
                  <td className="px-2 py-2 text-xs">{invStatus === "Dospela" ? <Link to="/fakture" className="text-destructive">{invStatus}</Link> : invStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
          <span>Sati ovog meseca: plan {planned} · stvarno {actual}</span>
          <span>Prelaze plan: {over.length ? over.map((r) => r.c.name).join(", ") : "nijedan"}</span>
          <span>Ukupni retainer {eur(rows.reduce((s, r) => s + r.profit.revenue, 0))} · procenjena bruto marža {eur(rows.reduce((s, r) => s + r.profit.margin, 0))}</span>
        </div>
      )}
    </section>
  );
}
