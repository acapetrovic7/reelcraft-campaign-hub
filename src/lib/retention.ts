import { belgradeToday, type Row } from "@/lib/crm";

type Client = Pick<Row<"clients">, "id" | "name" | "stage" | "archived" | "monthly_fee" | "contract_start" | "contract_end" | "notice_days" | "churned_at" | "churn_reason">;

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);

export const isCurrentClient = (c: Pick<Client, "stage" | "archived">) => (c.stage === "active" || c.stage === "paused") && !c.archived;

/** Klijent koji je ikada bio u saradnji (ima početak), aktivan ili otišao. */
const everClient = (c: Client) => !!c.contract_start;

export type Checkpoint = { client: Client; day: 30 | 60 | 90; date: string; inDays: number };

/**
 * Metrike retencije. Prozor za churn je poslednjih 90 dana.
 * - churnRate90: otišli u 90 dana / (sadašnji + otišli u 90 dana)
 * - avgTenureMonths: prosečno trajanje saradnje (aktivni do danas, otišli do datuma odlaska)
 * - ltv: prosečan retainer × prosečno trajanje
 */
export function retentionMetrics(clients: Client[], today = belgradeToday()) {
  const current = clients.filter(isCurrentClient);
  const active = current.filter((c) => c.stage === "active");
  const mrr = active.reduce((s, c) => s + Number(c.monthly_fee), 0);
  const from90 = addDays(today, -90);
  const churned = clients.filter((c) => c.churned_at && !isCurrentClient(c));
  const churned90 = churned.filter((c) => (c.churned_at ?? "") >= from90);
  const churnedMrr90 = churned90.reduce((s, c) => s + Number(c.monthly_fee), 0);
  const base = current.length + churned90.length;

  const tenures = clients.filter(everClient).map((c) => Math.max(0, days(c.contract_start!, isCurrentClient(c) ? today : (c.churned_at ?? today))) / 30.44);
  const avgTenureMonths = tenures.length ? tenures.reduce((a, b) => a + b, 0) / tenures.length : null;
  const fees = clients.filter(everClient).map((c) => Number(c.monthly_fee)).filter((f) => f > 0);
  const avgFee = fees.length ? fees.reduce((a, b) => a + b, 0) / fees.length : 0;

  const reasons = new Map<string, number>();
  for (const c of churned) reasons.set(c.churn_reason || "unknown", (reasons.get(c.churn_reason || "unknown") ?? 0) + 1);

  const endingSoon = current
    .filter((c) => c.contract_end && days(today, c.contract_end) >= 0 && days(today, c.contract_end) <= Math.max(30, Number(c.notice_days ?? 30)))
    .sort((a, b) => (a.contract_end ?? "").localeCompare(b.contract_end ?? ""));

  // Kontrolne tačke 30/60/90 dana saradnje u narednih 14 dana (ili propuštene u poslednjih 7).
  const checkpoints: Checkpoint[] = [];
  for (const c of active) {
    if (!c.contract_start) continue;
    for (const day of [30, 60, 90] as const) {
      const date = addDays(c.contract_start, day);
      const inDays = days(today, date);
      if (inDays >= -7 && inDays <= 14) checkpoints.push({ client: c, day, date, inDays });
    }
  }
  checkpoints.sort((a, b) => a.inDays - b.inDays);

  return {
    mrr,
    activeCount: active.length,
    pausedCount: current.length - active.length,
    churned90: churned90.length,
    churnedMrr90,
    churnRate90: base > 0 ? churned90.length / base : null,
    avgTenureMonths,
    ltv: avgTenureMonths != null ? avgFee * avgTenureMonths : null,
    reasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]),
    endingSoon,
    checkpoints,
  };
}

/** Fakturisano po klijentu za mesec yyyy-MM (retainer_month ili datum kreiranja), bez otkazanih i nacrta. */
export function invoicedByClient(invoices: Pick<Row<"invoices">, "client_id" | "amount" | "status" | "retainer_month" | "created_at">[], month: string) {
  const map = new Map<string, number>();
  for (const i of invoices) {
    if (!i.client_id || i.status === "cancelled" || i.status === "draft") continue;
    if ((i.retainer_month ?? i.created_at).slice(0, 7) !== month) continue;
    map.set(i.client_id, (map.get(i.client_id) ?? 0) + Number(i.amount));
  }
  return map;
}
