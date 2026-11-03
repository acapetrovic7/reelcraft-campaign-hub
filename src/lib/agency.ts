import { addMonths, format, startOfMonth } from "date-fns";
import { srLatn } from "date-fns/locale";

export const isExistingClient = (stage: string) => stage === "active" || stage === "paused";

type Invoice = { status: string; amount: number; paid_date: string | null; created_at: string };
export function monthlyRevenue(invoices: Invoice[], today = new Date(), months = 6) {
  return Array.from({ length: months }, (_, i) => {
    const date = addMonths(startOfMonth(today), i - months + 1);
    const key = format(date, "yyyy-MM");
    return {
      month: format(date, "MMM yy", { locale: srLatn }),
      amount: invoices.filter((invoice) => invoice.status === "paid" &&
        (invoice.paid_date ?? invoice.created_at).slice(0, 7) === key)
        .reduce((sum, invoice) => sum + Number(invoice.amount), 0),
    };
  });
}

type Task = { id: string; title: string; due_date: string | null; done: boolean; client_id: string | null };
type Creative = { id: string; title: string; due_date: string | null; status: string; client_id: string | null };
type Event = { id: string; title: string; kind: string; event_date: string; start_time: string; client_id: string | null };
export type CalendarItem = { id: string; title: string; date: string; time: string; kind: string; source: "event" | "task" | "creative"; client_id: string | null };
export function calendarItems(events: Event[], tasks: Task[], creatives: Creative[]): CalendarItem[] {
  return [
    ...events.map((e): CalendarItem => ({ ...e, date: e.event_date, time: e.start_time.slice(0, 5), source: "event" })),
    ...tasks.filter((t) => t.due_date && !t.done).map((t): CalendarItem => ({ ...t, date: t.due_date ?? "", time: "", kind: "task", source: "task" })),
    ...creatives.filter((c) => c.due_date && !["live", "winner", "killed"].includes(c.status)).map((c): CalendarItem => ({ ...c, date: c.due_date ?? "", time: "", kind: "creative", source: "creative" })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}