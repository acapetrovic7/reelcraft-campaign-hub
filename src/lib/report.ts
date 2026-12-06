import { addMonths, format, parseISO } from "date-fns";
import { srLatn } from "date-fns/locale";

/** Minimalni oblici podataka koje izveštaj koristi: isti su u CRM-u i u portalu. */
export type ReportCreative = { id: string; title: string; kind: string; hook: string | null; hook_type: string | null; link: string | null; completed_date: string | null; is_template: boolean; result_status: string; winner_reason: string | null; test_roas: number | null; test_cpa: number | null; test_spend: number | null; client_id: string | null };
export type ReportCampaign = { id: string; name: string; objective: string; client_id: string | null };
export type ReportRow = { campaign_id: string; period_from: string; period_to: string; spend: number; revenue: number; purchases: number; leads: number; qualified_leads: number; booked_calls: number };
export type ReportMonth = { month: string; report_summary: string | null; report_next_steps: string | null; report_published: boolean };
export type ReportClient = { id: string; pkg_video: number; pkg_static: number; business_type: string };

export const monthKey = (iso: string) => iso.slice(0, 7);
export const monthTitle = (key: string) => format(parseISO(`${key}-01`), "LLLL yyyy.", { locale: srLatn });
export const lastMonths = (todayIso: string, n: number) => Array.from({ length: n }, (_, i) => format(addMonths(parseISO(`${todayIso.slice(0, 7)}-01`), -i), "yyyy-MM"));

export function monthlyReport(key: string, data: { client: ReportClient; creatives: ReportCreative[]; campaigns: ReportCampaign[]; reports: ReportRow[]; months: ReportMonth[] }) {
  const from = `${key}-01`;
  const to = format(addMonths(parseISO(from), 1), "yyyy-MM-dd");
  const campaignIds = new Set(data.campaigns.filter((c) => c.client_id === data.client.id).map((c) => c.id));
  // Samo izveštaji kampanja čiji je ceo period unutar meseca (kao i u ostatku CRM-a).
  const rows = data.reports.filter((r) => campaignIds.has(r.campaign_id) && r.period_from >= from && r.period_to < to);
  const sum = (k: keyof Pick<ReportRow, "spend" | "revenue" | "purchases" | "leads" | "qualified_leads" | "booked_calls">) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const spend = sum("spend"), revenue = sum("revenue"), purchases = sum("purchases"), leads = sum("leads");
  const delivered = data.creatives.filter((c) => c.client_id === data.client.id && !c.is_template && c.completed_date && c.completed_date >= from && c.completed_date < to);
  const winners = delivered.filter((c) => c.result_status === "winner");
  const note = data.months.find((m) => m.month.slice(0, 7) === key);
  return {
    key,
    title: monthTitle(key),
    hasNumbers: rows.length > 0,
    spend, revenue, purchases, leads,
    qualifiedLeads: sum("qualified_leads"), bookedCalls: sum("booked_calls"),
    roas: spend > 0 && revenue > 0 ? revenue / spend : null,
    cpa: purchases > 0 ? spend / purchases : null,
    cpl: leads > 0 ? spend / leads : null,
    delivered,
    deliveredVideo: delivered.filter((c) => c.kind !== "static").length,
    deliveredStatic: delivered.filter((c) => c.kind === "static").length,
    quotaVideo: Number(data.client.pkg_video ?? 0),
    quotaStatic: Number(data.client.pkg_static ?? 0),
    winners,
    summary: note?.report_summary ?? "",
    nextSteps: note?.report_next_steps ?? "",
    published: !!note?.report_published,
  };
}
export type MonthlyReport = ReturnType<typeof monthlyReport>;
