import type { Option } from "@/lib/crm";

/* ───────────── Leadovi: follow-up ───────────── */

export const CONTACT_CHANNELS: Option[] = [
  { value: "", label: "—" },
  { value: "instagram", label: "Instagram DM" },
  { value: "facebook", label: "Facebook" },
  { value: "email", label: "Mejl" },
  { value: "phone", label: "Poziv" },
  { value: "whatsapp", label: "WhatsApp / Viber" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "referral", label: "Preporuka" },
  { value: "other", label: "Ostalo" },
];

/** Aktivnost (client_activities.kind) koja odgovara kanalu. */
export function activityKindFor(channel: string | null | undefined) {
  if (channel === "phone") return "call";
  if (channel === "email") return "email";
  return "message";
}

/** Razmak do sledećeg javljanja raste: posle 1. kontakta 3 dana, posle 2. 4 dana, posle 3. i kasnijih 7 dana. */
export function nextFollowupDays(followupCount: number) {
  return followupCount <= 1 ? 3 : followupCount === 2 ? 4 : 7;
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

type Lead = { stage: string; archived: boolean; next_contact_date: string | null };
const OPEN_LEAD = ["lead", "contacted", "call", "proposal"];
export const isOpenLead = (c: Pick<Lead, "stage" | "archived">) => !c.archived && OPEN_LEAD.includes(c.stage);

/** Leadovi za danas: kontakt je danas ili kasni; najstariji prvi. */
export function leadsToContact<T extends Lead>(leads: T[], today: string) {
  return leads
    .filter((c) => isOpenLead(c) && !!c.next_contact_date && c.next_contact_date <= today)
    .sort((a, b) => (a.next_contact_date ?? "").localeCompare(b.next_contact_date ?? ""));
}

/** Izmene na leadu posle javljanja. */
export function followupUpdate(lead: { stage: string; followup_count: number }, today: string) {
  const count = Number(lead.followup_count ?? 0) + 1;
  return {
    followup_count: count,
    last_contact_date: today,
    next_contact_date: addDays(today, nextFollowupDays(count)),
    ...(lead.stage === "lead" ? { stage: "contacted" } : {}),
  };
}

/* ───────────── Skripte ───────────── */

/** Prosečan tempo govora za reel: ~2,5 reči u sekundi (oko 150 reči u minuti). */
export const WORDS_PER_SECOND = 2.5;

export function wordCount(...parts: (string | null | undefined)[]) {
  return parts.join(" ").trim().split(/\s+/).filter(Boolean).length;
}

export function scriptSeconds(...parts: (string | null | undefined)[]) {
  return Math.round(wordCount(...parts) / WORDS_PER_SECOND);
}

/** Ceo tekst skripte za kopiranje (npr. u teleprompter ili za snimanje glasa). */
export function fullScript(c: { hook?: string | null; script?: string | null; cta?: string | null }) {
  return [c.hook, c.script, c.cta].map((p) => p?.trim()).filter(Boolean).join("\n\n");
}

/** Prazan šablon VSL reela kao početna tačka. */
export const VSL_SKELETON = `[0–3 s] HOOK — zaustavi skrol (ide u polje Hook)

[3–10 s] PROBLEM — šta gledaoca muči, njegovim rečima

[10–25 s] REŠENJE — proizvod/usluga i kako tačno pomaže

[25–40 s] DOKAZ — rezultat, svedočanstvo, brojka, demo

[40–50 s] PONUDA — šta dobija i zašto baš sada`;
