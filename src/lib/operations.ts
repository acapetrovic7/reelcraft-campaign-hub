import { belgradeToday, type Row } from "@/lib/crm";

export function winningCreatives<T extends { result_status: string }>(creatives: T[]) {
  return creatives.filter((creative) => creative.result_status === "winner");
}

export type TaskFilter = "open" | "today" | "overdue" | "waiting_client" | "done";
export function taskMatches(task: Pick<Row<"tasks">, "status" | "due_date">, filter: TaskFilter, today = belgradeToday()) {
  if (filter === "done") return task.status === "done";
  if (task.status === "done") return false;
  if (filter === "today") return task.due_date === today;
  if (filter === "overdue") return !!task.due_date && task.due_date < today;
  if (filter === "waiting_client") return task.status === "waiting_client";
  return true;
}
export function contractedRetainers(clients: Pick<Row<"clients">, "stage" | "archived" | "monthly_fee">[]) {
  return clients.filter((c) => c.stage === "active" && !c.archived).reduce((sum, c) => sum + Number(c.monthly_fee), 0);
}
export function reportsInPeriod(reports: Row<"campaign_reports">[], from: string, to: string) {
  return reports.filter((r) => (!from || r.period_from >= from) && (!to || r.period_to <= to));
}
export function reportTotals(reports: Pick<Row<"campaign_reports">, "spend" | "revenue" | "purchases" | "leads" | "qualified_leads" | "booked_calls" | "sales">[]) {
  return reports.reduce((sum, r) => ({ spend: sum.spend + Number(r.spend), revenue: sum.revenue + Number(r.revenue), purchases: sum.purchases + r.purchases, leads: sum.leads + r.leads, qualified_leads: sum.qualified_leads + r.qualified_leads, booked_calls: sum.booked_calls + r.booked_calls, sales: sum.sales + r.sales }), { spend: 0, revenue: 0, purchases: 0, leads: 0, qualified_leads: 0, booked_calls: 0, sales: 0 });
}