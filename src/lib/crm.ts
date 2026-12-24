import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STANDARD_PACKAGE_FEES } from "@/lib/agency";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;

export type TableName = "clients" | "creatives" | "campaigns" | "invoices" | "tasks" | "calendar_events" | "campaign_reports" | "client_activities" | "client_months" | "recurring_tasks" | "agency_settings" | "client_stage_history" | "email_pipeline";
export type Row<T extends TableName> = Database["public"]["Tables"][T]["Row"];
export type Insert<T extends TableName> = Database["public"]["Tables"][T]["Insert"];

export type Option = { value: string; label: string };

export const CLIENT_STAGES: Option[] = [
  { value: "prospect", label: "Prospekt (nije kontaktiran)" },
  { value: "lead", label: "Novi lead" },
  { value: "contacted", label: "Kontaktiran" },
  { value: "call", label: "Zakazan poziv" },
  { value: "proposal", label: "Poslata ponuda" },
  { value: "active", label: "Aktivan klijent" },
  { value: "paused", label: "Pauziran" },
  { value: "lost", label: "Izgubljen" },
];
export const BUSINESS_TYPES: Option[] = [
  { value: "ecommerce", label: "E-commerce" },
  { value: "leadgen", label: "Lead gen" },
  { value: "local", label: "Lokalni biznis" },
  { value: "other", label: "Ostalo" },
];
export const CREATIVE_KINDS: Option[] = [
  { value: "vsl", label: "VSL reel" },
  { value: "static", label: "Static ad" },
  { value: "ugc", label: "UGC" },
  { value: "carousel", label: "Carousel" },
];
export const PRODUCTION_STATUSES: Option[] = [
  { value: "idea", label: "Ideja" },
  { value: "script", label: "Scenario" },
  { value: "shooting", label: "Snimanje" },
  { value: "editing", label: "Montaža" },
  { value: "review", label: "Na odobrenju" },
  { value: "ready", label: "Spremna" },
];
export const CREATIVE_STATUSES = PRODUCTION_STATUSES;
export const ADVERTISING_STATUSES: Option[] = [ { value: "untested", label: "Nije testirana" }, { value: "testing", label: "Testiranje" }, { value: "active", label: "Aktivna" }, { value: "paused", label: "Pauzirana" } ];
export const RESULT_STATUSES: Option[] = [ { value: "insufficient", label: "Nedovoljno podataka" }, { value: "below", label: "Ispod cilja" }, { value: "meets", label: "Zadovoljava cilj" }, { value: "winner", label: "Winner" } ];
export const TASK_STATUSES: Option[] = [ { value: "open", label: "Otvoren" }, { value: "in_progress", label: "U toku" }, { value: "waiting_client", label: "Čeka klijenta" }, { value: "done", label: "Završen" } ];
export function belgradeToday(now = new Date()) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade", year: "numeric", month: "2-digit", day: "2-digit" }).format(now); }
export const CAMPAIGN_OBJECTIVES: Option[] = [
  { value: "sales", label: "Prodaja" },
  { value: "leads", label: "Leadovi" },
  { value: "traffic", label: "Saobraćaj" },
  { value: "awareness", label: "Prepoznatljivost" },
];
export const CAMPAIGN_STATUSES: Option[] = [
  { value: "testing", label: "Testiranje" },
  { value: "active", label: "Aktivna" },
  { value: "scaling", label: "Skaliranje" },
  { value: "paused", label: "Pauzirana" },
  { value: "ended", label: "Završena" },
];
export const INVOICE_STATUSES: Option[] = [
  { value: "draft", label: "Nacrt" },
  { value: "unpaid", label: "Neplaćena" },
  { value: "paid", label: "Plaćena" },
  { value: "cancelled", label: "Otkazana" },
];
export const CURRENCIES: Option[] = [ { value: "EUR", label: "EUR" }, { value: "RSD", label: "RSD" }, { value: "USD", label: "USD" } ];
export const money = (n: number | null | undefined, currency = "EUR") =>
  new Intl.NumberFormat("sr-RS", { style: "currency", currency: currency || "EUR", maximumFractionDigits: 0 }).format(Number(n ?? 0));

/** Paketi agencije. Izbor standardnog paketa u bazi automatski postavlja cenu i VSL kvotu. */
export const PACKAGES: Option[] = [
  { value: "base", label: `Osnovni · ${STANDARD_PACKAGE_FEES.base} €` },
  { value: "vsl3", label: `Osnovni + 4 VSL · ${STANDARD_PACKAGE_FEES.vsl3} €` },
  { value: "vsl5", label: `Osnovni + 7 VSL · ${STANDARD_PACKAGE_FEES.vsl5} €` },
  { value: "custom", label: "Custom" },
];
export const APPROVAL_STATUSES: Option[] = [
  { value: "internal", label: "Interno" },
  { value: "sent", label: "Poslato klijentu" },
  { value: "approved", label: "Odobreno" },
  { value: "changes", label: "Traži izmene" },
];
export const HOOK_TYPES: Option[] = [
  { value: "", label: "—" },
  { value: "problem", label: "Problem → rešenje" },
  { value: "testimonial", label: "Svedočanstvo / UGC" },
  { value: "stat", label: "Šok statistika / brojka" },
  { value: "demo", label: "Demo proizvoda" },
  { value: "offer", label: "Ponuda / popust" },
  { value: "story", label: "Priča / founder" },
  { value: "contrarian", label: "Kontra mišljenje" },
  { value: "comparison", label: "Poređenje / pre-posle" },
];
export const CHURN_REASONS: Option[] = [
  { value: "", label: "—" },
  { value: "results", label: "Nezadovoljni rezultatima" },
  { value: "budget", label: "Budžet / cena" },
  { value: "inhouse", label: "Prebacili in-house" },
  { value: "competitor", label: "Prešli kod druge agencije" },
  { value: "business", label: "Promena u biznisu / pauza" },
  { value: "communication", label: "Komunikacija / saradnja" },
  { value: "other", label: "Ostalo" },
];
export const PRIORITIES: Option[] = [
  { value: "low", label: "Nizak" },
  { value: "normal", label: "Normalan" },
  { value: "high", label: "Hitno" },
];

export const labelOf = (opts: Option[], v: string | null | undefined) =>
  opts.find((o) => o.value === v)?.label ?? v ?? "—";

export const eur = (n: number | null | undefined) =>
  new Intl.NumberFormat("sr-RS", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(
    Number(n ?? 0),
  );

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("sr-RS", { day: "numeric", month: "short" }) : "—";

export function campaignMetrics(c: Pick<Row<"campaigns">, "spend" | "revenue" | "leads" | "purchases">) {
  const spend = Number(c.spend);
  return {
    roas: spend > 0 ? Number(c.revenue) / spend : null,
    cpl: c.leads > 0 ? spend / c.leads : null,
    cpa: c.purchases > 0 ? spend / c.purchases : null,
  };
}

export function isOverdue(due: string | null | undefined, today = new Date()) {
  if (!due) return false;
  return due.slice(0, 10) < belgradeToday(today);
}

export function useRows<T extends TableName>(table: T) {
  return useQuery({
    queryKey: [table],
    queryFn: async () => {
      const { data, error } = await db.from(table).select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Row<T>[];
    },
  });
}

export function useSave<T extends TableName>(table: T) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string | undefined; values: Record<string, unknown> }) => {
      const q = id
        ? db.from(table).update(values as never).eq("id", id)
        : db.from(table).insert(values as never);
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemove(table: TableName) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] });
      toast.success("Obrisano");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useBillRetainers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc("bill_monthly_retainers");
      if (error) throw error;
      return Number(data);
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      toast.success(count ? `Kreirano faktura: ${count}` : "Retaineri su već fakturisani ili nema aktivnih retainera.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useGenerateRecurring() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc("generate_recurring_tasks");
      if (error) throw error;
      return Number(data);
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success(n ? `Generisano obaveza: ${n}` : "Sve obaveze za ovaj period već postoje.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePlanCreatives() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc("plan_monthly_creatives");
      if (error) throw error;
      return Number(data);
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ["creatives"] });
      toast.success(n ? `Isplanirano kreativa: ${n}` : "Plan za ovaj mesec već postoji (ili klijenti nemaju kvotu u paketu).");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return `${n} ${m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many}`;
};
