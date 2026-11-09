import { belgradeToday, type Row } from "@/lib/crm";

export type Health = "red" | "yellow" | "green" | "missing";
export const HEALTH_LABEL: Record<Health, string> = { red: "Crveno", yellow: "Žuto", green: "Zeleno", missing: "Nedostaju podaci" };

type C = Pick<Row<"clients">, "id" | "pkg_video" | "pkg_static" | "pkg_other" | "pkg_reports" | "pkg_calls" | "pkg_extra_qty" | "pkg_extra_name">;
type Cr = Pick<Row<"creatives">, "client_id" | "kind" | "production_status" | "completed_date">;
type Rep = Pick<Row<"campaign_reports">, "campaign_id" | "period_to">;
type Camp = Pick<Row<"campaigns">, "id" | "client_id">;
type Ev = Pick<Row<"calendar_events">, "client_id" | "kind" | "event_date">;

export const VIDEO_KINDS = ["vsl", "ugc"];
export function kindGroup(kind: string) { return VIDEO_KINDS.includes(kind) ? "video" : kind === "static" ? "static" : "other"; }

export type DeliveryLine = { key: string; label: string; done: number; target: number };
/** Isporuka za mesec yyyy-MM: kreative po completed_date, izveštaji po period_to, pozivi = sastanci. */
export function monthlyDelivery(client: C, month: string, d: { creatives: Cr[]; campaigns: Camp[]; reports: Rep[]; events: Ev[]; extraDelivered?: number | undefined }) {
  const ready = d.creatives.filter((c) => c.client_id === client.id && c.production_status === "ready");
  const inMonth = ready.filter((c) => c.completed_date?.slice(0, 7) === month);
  const count = (g: string) => inMonth.filter((c) => kindGroup(c.kind) === g).length;
  const campIds = new Set(d.campaigns.filter((c) => c.client_id === client.id).map((c) => c.id));
  const lines: DeliveryLine[] = [
    { key: "video", label: "Video oglasi", done: count("video"), target: client.pkg_video },
    { key: "static", label: "Statični oglasi", done: count("static"), target: client.pkg_static },
    { key: "other", label: "Druge kreative", done: count("other"), target: client.pkg_other },
    { key: "reports", label: "Izveštaji", done: d.reports.filter((r) => campIds.has(r.campaign_id) && r.period_to.slice(0, 7) === month).length, target: client.pkg_reports },
    { key: "calls", label: "Pozivi / konsultacije", done: d.events.filter((e) => e.client_id === client.id && e.kind === "meeting" && e.event_date.slice(0, 7) === month).length, target: client.pkg_calls },
  ];
  if (client.pkg_extra_qty > 0) lines.push({ key: "extra", label: client.pkg_extra_name || "Dodatna stavka", done: d.extraDelivered ?? 0, target: client.pkg_extra_qty });
  return { lines: lines.filter((l) => l.target > 0 || l.done > 0), undated: ready.filter((c) => !c.completed_date).length };
}

/** Kraj meseca blizu (od 22.) i ispod 50% cilja za neku stavku. */
export function deliveryLagging(lines: DeliveryLine[], today = belgradeToday()) {
  if (Number(today.slice(8, 10)) < 22) return [];
  return lines.filter((l) => l.target > 0 && l.done / l.target < 0.5);
}

export type HealthInput = {
  client: Pick<Row<"clients">, "id" | "responsible_person" | "primary_kpi" | "kpi_target" | "next_contact_date">;
  tasks: Pick<Row<"tasks">, "client_id" | "status" | "due_date" | "priority">[];
  invoices: Pick<Row<"invoices">, "client_id" | "status" | "due_date">[];
  creatives: Pick<Row<"creatives">, "client_id" | "production_status">[];
  campaigns: Camp[];
  reports: Pick<Row<"campaign_reports">, "campaign_id" | "updated_at">[];
  lagging?: DeliveryLine[];
  today?: string;
};
export function clientHealth({ client, tasks, invoices, creatives, campaigns, reports, lagging = [], today = belgradeToday() }: HealthInput) {
  const red: string[] = [], yellow: string[] = [];
  const late = tasks.filter((t) => t.client_id === client.id && t.status !== "done" && !!t.due_date && t.due_date < today);
  const overdueInv = invoices.filter((i) => i.client_id === client.id && i.status === "unpaid" && !!i.due_date && i.due_date < today);
  if (overdueInv.length) red.push(`Dospela neplaćena faktura (${overdueInv.length})`);
  const lateUrgent = late.filter((t) => t.priority === "high");
  if (lateUrgent.length) red.push(`Kasni hitan zadatak (${lateUrgent.length})`);
  if (late.length > lateUrgent.length) yellow.push(`Kasni zadatak (${late.length - lateUrgent.length})`);
  if (client.next_contact_date && client.next_contact_date < today) yellow.push("Kasni kontakt");
  const review = creatives.filter((c) => c.client_id === client.id && c.production_status === "review").length;
  if (review) yellow.push(`Kreative na odobrenju (${review})`);
  const campIds = new Set(campaigns.filter((c) => c.client_id === client.id).map((c) => c.id));
  const weekAgo = new Date(Date.parse(today + "T12:00:00Z") - 7 * 864e5).toISOString().slice(0, 10);
  if (!reports.some((r) => campIds.has(r.campaign_id) && r.updated_at.slice(0, 10) >= weekAgo)) yellow.push("Nema izveštaja kampanje u poslednjih 7 dana");
  for (const l of lagging) yellow.push(`Isporuka zaostaje: ${l.label} ${l.done}/${l.target}`);
  const missing = [!client.responsible_person && "odgovorna osoba", !client.primary_kpi && "primarni KPI", client.kpi_target == null && "cilj KPI"].filter(Boolean) as string[];
  const status: Health = red.length ? "red" : yellow.length ? "yellow" : missing.length ? "missing" : "green";
  const reasons = status === "red" ? [...red, ...yellow] : status === "yellow" ? yellow : status === "missing" ? [`Nedostaje: ${missing.join(", ")}`] : ["Bez upozorenja"];
  return { status, reasons, lateTasks: late.length, review };
}

export function profitability(retainer: number, m: { actual_hours: number; external_cost: number } | undefined) {
  const revenue = Number(retainer); const cost = Number(m?.external_cost ?? 0); const hours = Number(m?.actual_hours ?? 0);
  const margin = revenue - cost;
  return { revenue, margin, marginPct: revenue > 0 ? margin / revenue : null, perHour: hours > 0 ? revenue / hours : null };
}

/** KPI ostvareno iz izveštaja: prepoznaje ROAS, CPL, CPA, leadove, prodaje, kupovine. */
export function kpiActual(kpi: string | null, t: { spend: number; revenue: number; leads: number; sales: number; purchases: number }) {
  const k = (kpi ?? "").toLowerCase();
  if (k.includes("roas")) return t.spend > 0 ? t.revenue / t.spend : null;
  if (k.includes("cpl")) return t.leads > 0 ? t.spend / t.leads : null;
  if (k.includes("cpa")) return t.purchases > 0 ? t.spend / t.purchases : null;
  if (k.includes("lead")) return t.leads;
  if (k.includes("prodaj")) return t.sales;
  if (k.includes("kupov")) return t.purchases;
  return null;
}

export const ONBOARDING_ITEMS = ["Potpisan dogovor", "Plaćen prvi račun", "Pristup Business Manageru", "Pristup oglasnom nalogu", "Pristup Facebook/Instagram stranici", "Pixel/CAPI provera", "Pristup sajtu/analyticsu", "Drive folder", "Prikupljeni brend materijali", "Definisan KPI i budžet", "Zakazan početni sastanak"];
export type OnboardingState = Record<string, { done?: boolean; date?: string; note?: string }>;
export const onboardingPct = (s: OnboardingState) => Math.round((ONBOARDING_ITEMS.filter((i) => s[i]?.done).length / ONBOARDING_ITEMS.length) * 100);
