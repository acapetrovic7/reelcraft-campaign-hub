import { belgradeToday, type Row } from "@/lib/crm";

export type Health = "red" | "yellow" | "green" | "missing";
export const HEALTH_LABEL: Record<Health, string> = { red: "Hitno", yellow: "Traži pažnju", green: "U redu", missing: "Dopuni podatke" }
export const HEALTH_ORDER: Record<Health, number> = { red: 0, yellow: 1, missing: 2, green: 3 };;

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
  client: Pick<Row<"clients">, "id" | "next_step" | "next_contact_date"> & Partial<Pick<Row<"clients">, "contract_end" | "notice_days">>;
  tasks: Pick<Row<"tasks">, "client_id" | "status" | "due_date" | "priority">[];
  invoices: Pick<Row<"invoices">, "client_id" | "status" | "due_date">[];
  creatives: (Pick<Row<"creatives">, "client_id" | "production_status"> & Partial<Pick<Row<"creatives">, "approval_status" | "approval_sent_at">>)[];
  /** Rezultat naspram cilja (poslednjih 30 dana). */
  kpi?: { name: string | null; actual: number | null; target: number | null } | undefined;
  /** Stavke paketa koje kasne pred kraj meseca. */
  deliveryLag?: DeliveryLine[] | undefined;
  today?: string;
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function clientHealth({ client, tasks, invoices, creatives, kpi, deliveryLag = [], today = belgradeToday() }: HealthInput) {
  const red: string[] = [], yellow: string[] = [];
  const late = tasks.filter((t) => t.client_id === client.id && t.status !== "done" && !!t.due_date && t.due_date < today);
  const overdueInv = invoices.filter((i) => i.client_id === client.id && i.status === "unpaid" && !!i.due_date && i.due_date < today);
  if (overdueInv.length) red.push(`Dospela neplaćena faktura (${overdueInv.length})`);
  const lateUrgent = late.filter((t) => t.priority === "high");
  if (lateUrgent.length) red.push(`Kasni hitan zadatak (${lateUrgent.length})`);
  const kpiState = kpi ? kpiStatus(kpi.name, kpi.actual, kpi.target) : null;
  if (kpiState === "bad") red.push(`KPI daleko ispod cilja (${kpi?.name})`);
  if (kpiState === "below") yellow.push(`KPI ispod cilja (${kpi?.name})`);
  if (late.length > lateUrgent.length) yellow.push(`Kasni zadatak (${late.length - lateUrgent.length})`);
  if (client.next_contact_date && client.next_contact_date < today) yellow.push("Kasni kontakt");
  const mine = creatives.filter((c) => c.client_id === client.id);
  const review = mine.filter((c) => c.production_status === "review").length;
  const stuck = mine.filter((c) => c.approval_status === "sent" && c.approval_sent_at && daysBetween(c.approval_sent_at, today) > 2).length;
  if (stuck) yellow.push(`Klijent ne odobrava > 2 dana (${stuck})`);
  else if (review) yellow.push(`Kreative na odobrenju (${review})`);
  if (deliveryLag.length) yellow.push(`Isporuka kasni: ${deliveryLag.map((l) => `${l.label} ${l.done}/${l.target}`).join(", ")}`);
  if (client.contract_end) {
    const left = daysBetween(today, client.contract_end);
    if (left >= 0 && left <= Math.max(30, Number(client.notice_days ?? 30))) yellow.push(`Ugovor ističe za ${left} d`);
  }
  const missing = [!client.next_step && "sledeći korak", !client.next_contact_date && "datum kontakta"].filter(Boolean) as string[];
  const status: Health = red.length ? "red" : yellow.length ? "yellow" : missing.length ? "missing" : "green";
  const reasons = status === "red" ? [...red, ...yellow] : status === "yellow" ? yellow : status === "missing" ? [`Nedostaje: ${missing.join(", ")}`] : ["Nema upozorenja"];
  return { status, reasons, lateTasks: late.length, review, kpiState };
}

/** Da li je za KPI bolja veća (ROAS, leadovi) ili manja vrednost (CPA, CPL). */
export function kpiLowerIsBetter(kpi: string | null) {
  const k = (kpi ?? "").toLowerCase();
  return k.includes("cpa") || k.includes("cpl") || k.includes("cena") || k.includes("cost");
}
/** ok = na cilju; below = do 20% lošije; bad = više od 20% lošije; null = nema podataka. */
export function kpiStatus(kpi: string | null, actual: number | null, target: number | null): "ok" | "below" | "bad" | null {
  if (actual == null || target == null || !(Number(target) > 0)) return null;
  const ratio = kpiLowerIsBetter(kpi) ? Number(target) / actual : actual / Number(target);
  if (!Number.isFinite(ratio)) return null;
  return ratio >= 1 ? "ok" : ratio >= 0.8 ? "below" : "bad";
}

export type Profit = { revenue: number; cost: number; margin: number; marginPct: number | null; perHour: number | null; hours: number };
/**
 * Profitabilnost meseca: prihod = fakturisano za taj mesec (bez otkazanih), a ako faktura
 * još nema — ugovoreni retainer. Trošak = spoljni troškovi + sati × interna cena sata.
 */
export function profitability(retainer: number, m: { actual_hours: number; external_cost: number } | undefined, opts: { invoiced?: number | null | undefined; hourlyCost?: number | undefined } = {}): Profit {
  const revenue = opts.invoiced != null && opts.invoiced > 0 ? Number(opts.invoiced) : Number(retainer);
  const hours = Number(m?.actual_hours ?? 0);
  const cost = Number(m?.external_cost ?? 0) + hours * Number(opts.hourlyCost ?? 0);
  const margin = revenue - cost;
  return { revenue, cost, margin, hours, marginPct: revenue > 0 ? margin / revenue : null, perHour: hours > 0 ? margin / hours : null };
}

/** Kandidat za Winner na osnovu test metrika i cilja klijenta (predlog, ne automatska odluka). */
export function winnerCandidate(c: Pick<Row<"creatives">, "result_status" | "test_spend" | "test_cpa" | "test_roas">, client: Pick<Row<"clients">, "primary_kpi" | "kpi_target"> | undefined) {
  if (!client || c.result_status === "winner" || !(Number(c.test_spend) >= 30) || !(Number(client.kpi_target) > 0)) return false;
  const target = Number(client.kpi_target);
  if (kpiLowerIsBetter(client.primary_kpi)) return c.test_cpa != null && Number(c.test_cpa) > 0 && Number(c.test_cpa) <= target * 0.8;
  if ((client.primary_kpi ?? "").toLowerCase().includes("roas")) return c.test_roas != null && Number(c.test_roas) >= target * 1.2;
  return false;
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
