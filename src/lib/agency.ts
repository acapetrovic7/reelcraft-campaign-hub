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
type Creative = { id: string; title: string; due_date: string | null; production_status: string; client_id: string | null };
type Event = { id: string; title: string; kind: string; event_date: string; start_time: string; client_id: string | null };
type Lead = { id: string; name: string; next_step: string | null; next_contact_date: string | null; stage: string; archived: boolean };
export type CalendarItem = { id: string; title: string; date: string; time: string; kind: string; source: "event" | "task" | "creative" | "lead"; client_id: string | null };
export function calendarItems(events: Event[], tasks: Task[], creatives: Creative[], leads: Lead[] = []): CalendarItem[] {
  return [
    ...events.map((e): CalendarItem => ({ ...e, date: e.event_date, time: e.start_time.slice(0, 5), source: "event" })),
    ...tasks.filter((t) => t.due_date && !t.done).map((t): CalendarItem => ({ ...t, date: t.due_date ?? "", time: "", kind: "task", source: "task" })),
    ...creatives.filter((c) => c.due_date && c.production_status !== "ready").map((c): CalendarItem => ({ ...c, date: c.due_date ?? "", time: "", kind: "creative", source: "creative" })),
    ...leads.filter((c) => c.next_contact_date && !c.archived && !isExistingClient(c.stage) && c.stage !== "lost").map((c): CalendarItem => ({ id: c.id, title: `${c.name} · ${c.next_step || "Kontakt"}`, date: c.next_contact_date ?? "", time: "", kind: "followup", source: "lead", client_id: c.id })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
/** Paketi agencije: osnovni 279€, svaka VSL kreativa 99€. Izvor istine je clients.package + pkg_video. */
export const BASE_FEE = 279;
export const VSL_PRICE = 99;
// Stored package IDs remain stable when the agency changes its offers.
export const STANDARD_PACKAGE_FEES = { base: BASE_FEE, vsl3: BASE_FEE + 4 * VSL_PRICE, vsl5: BASE_FEE + 7 * VSL_PRICE };
const PACKAGE_LABEL: Record<string, string> = { base: "Vođenje reklama", vsl3: "Vođenje + 4 VSL", vsl5: "Vođenje + 7 VSL", custom: "Custom" };
export function clientPackage(client: { package?: string | null; pkg_video?: number | null }) {
  return { label: PACKAGE_LABEL[client.package ?? "custom"] ?? "Custom", vsl: Number(client.pkg_video ?? 0) };
}

type QuotaCreative = { client_id: string | null; kind: string; production_status: string; completed_date: string | null };
/** Video kreative (VSL/UGC) klijenta završene u mesecu (yyyy-MM) — isto pravilo kao na profilu klijenta. */
export function monthlyVsl(creatives: QuotaCreative[], clientId: string, month: string) {
  const ready = creatives.filter((c) => c.client_id === clientId && (c.kind === "vsl" || c.kind === "ugc") && c.production_status === "ready" && c.completed_date?.slice(0, 7) === month);
  return { ready: ready.length };
}
