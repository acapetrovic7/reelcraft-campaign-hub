import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { belgradeToday, eur, fmtDate, useRows } from "@/lib/crm";
import { reportTotals } from "@/lib/operations";
import { HEALTH_LABEL, HEALTH_ORDER, clientHealth, deliveryLagging, kpiActual, monthlyDelivery, profitability, type Health } from "@/lib/health";
import { invoicedByClient } from "@/lib/retention";

const DOT: Record<Health, string> = { red: "bg-destructive", yellow: "bg-warning", green: "bg-success", missing: "bg-muted-foreground" };

export function ClientHealthBlock() {
  const clients = useRows("clients").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const invoices = useRows("invoices").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const campaigns = useRows("campaigns").data ?? [];
  const reports = useRows("campaign_reports").data ?? [];
  const months = useRows("client_months").data ?? [];
  const events = useRows("calendar_events").data ?? [];
  const settings = (useRows("agency_settings").data ?? [])[0];
  const hourlyCost = Number(settings?.hourly_cost ?? 0);
  const targetMargin = Number(settings?.target_margin_pct ?? 40) / 100;
  const [filter, setFilter] = useState<Health | "all">("all");
  const [person, setPerson] = useState("");
  const today = belgradeToday();
  const month = today.slice(0, 7);
  const from30 = new Date(Date.parse(today) - 30 * 86_400_000).toISOString().slice(0, 10);
  const invoiced = invoicedByClient(invoices, month);

  const rows = clients.filter((c) => c.stage === "active" && !c.archived).map((c) => {
    const m = months.find((x) => x.client_id === c.id && x.month.slice(0, 7) === month);
    const campIds = new Set(campaigns.filter((x) => x.client_id === c.id).map((x) => x.id));
    const tot = reportTotals(reports.filter((r) => campIds.has(r.campaign_id) && r.period_to >= from30 && r.period_to <= today));
    const kpi = kpiActual(c.primary_kpi, tot);
    const delivery = monthlyDelivery(c, month, { creatives, campaigns, reports, events, extraDelivered: m?.extra_delivered });
    const h = clientHealth({ client: c, tasks, invoices, creatives, today, kpi: { name: c.primary_kpi, actual: kpi, target: c.kpi_target }, deliveryLag: deliveryLagging(delivery.lines, today) });
    const inv = invoices.filter((i) => i.client_id === c.id && i.status !== "cancelled" && (i.retainer_month ?? i.created_at).slice(0, 7) === month);
    const invStatus = inv.length === 0 ? "Nema fakture" : inv.every((i) => i.status === "paid") ? "Plaćena" : inv.some((i) => i.status === "unpaid" && i.due_date && i.due_date < today) ? "Dospela" : "Neplaćena";
    return { c, h, tot, kpi, invStatus, m, profit: profitability(Number(c.monthly_fee), m, { invoiced: invoiced.get(c.id), hourlyCost }) };
  }).sort((a, b) => HEALTH_ORDER[a.h.status] - HEALTH_ORDER[b.h.status] || a.c.name.localeCompare(b.c.name));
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
          {(["all", "red", "yellow", "missing", "green"] as const).map((f) => (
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
              {["Klijent", "Status i razlog", "Odgovoran", "Sledeći korak", "Kasni", "Odobrenje", "KPI (30 d)", "Potrošnja / budžet", "Faktura", "Marža"].map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {shown.map(({ c, h, tot, kpi, invStatus, profit }) => (
                <tr key={c.id} className="border-b align-top last:border-0">
                  <td className="px-2 py-2"><Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">{c.name}</Link></td>
                  <td className="px-2 py-2"><span className="flex items-center gap-1.5 font-medium"><span className={`h-2 w-2 rounded-full ${DOT[h.status]}`} />{HEALTH_LABEL[h.status]}</span><span className="block text-xs text-muted-foreground">{h.reasons.join(" · ")}</span></td>
                  <td className="px-2 py-2 text-xs">{c.responsible_person || "—"}</td>
                  <td className="px-2 py-2 text-xs">{c.next_step || "—"}<div className="text-muted-foreground">{c.next_contact_date ? fmtDate(c.next_contact_date) : "—"}</div></td>
                  <td className="px-2 py-2">{h.lateTasks ? <Link to="/zadaci" className="text-destructive">{h.lateTasks}</Link> : 0}</td>
                  <td className="px-2 py-2">{h.review ? <Link to="/kreative" className="text-warning">{h.review}</Link> : 0}</td>
                  <td className={`px-2 py-2 text-xs ${h.kpiState === "bad" ? "text-destructive" : h.kpiState === "below" ? "text-warning" : h.kpiState === "ok" ? "text-success" : ""}`}>{c.primary_kpi ? `${c.primary_kpi}: ${kpi == null ? "—" : Number(kpi.toFixed(2))} / ${c.kpi_target ?? "—"}` : "—"}</td>
                  <td className="px-2 py-2 text-xs tabular-nums">{eur(tot.spend)} / {Number(c.ad_budget) > 0 ? eur(c.ad_budget) : "—"}</td>
                  <td className="px-2 py-2 text-xs">{invStatus === "Dospela" ? <Link to="/fakture" className="text-destructive">{invStatus}</Link> : invStatus}</td>
                  <td className={`px-2 py-2 text-xs tabular-nums ${profit.marginPct != null && profit.hours > 0 && profit.marginPct < targetMargin ? "text-destructive" : ""}`}>{profit.hours > 0 || profit.cost > 0 ? `${profit.marginPct == null ? "—" : Math.round(profit.marginPct * 100) + "%"}` : "—"}</td>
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
          <span>Ukupni retainer {eur(rows.reduce((s, r) => s + r.profit.revenue, 0))} · marža posle troškova i sati {eur(rows.reduce((s, r) => s + r.profit.margin, 0))}</span>
        </div>
      )}
    </section>
  );
}
