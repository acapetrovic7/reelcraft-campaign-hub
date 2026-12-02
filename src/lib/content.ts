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
    ...(lead.stage === "lead" || lead.stage === "prospect" ? { stage: "contacted" } : {}),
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

/* ───────────── Prospekti: poruke i linkovi ───────────── */

export type MessageTarget = { name: string; product?: string | null; contact_name?: string | null };

export const DEFAULT_FIRST_MESSAGE = `Zdravo! Video sam vaš oglas za {proizvod} — [konkretna pohvala oglasa].
Ja sam [tvoje ime] iz CopyPaste Media. Pravimo VSL reelove i vodimo Meta reklame za srpske webshopove.
Napisao sam 3 nova hooka i skriptu za {proizvod} koje biste mogli da testirate pored postojećeg oglasa. Da vam pošaljem? Besplatno je i bez obaveze.`;

export const FOLLOWUP_MESSAGES = [
  "Samo da se podsetim — skripta i 3 hooka za {proizvod} su spremni. Hoćete da ih pošaljem ovde?",
  "Poslednja poruka od mene na ovu temu 🙂 Primetio sam da [konkretno zapažanje o oglasu]. Kreativ posle par meseci obično „izgori“ pa CPA raste — ako želite sveže varijacije, tu sam.",
  "Evo jednog hooka za {proizvod} koji bih ja prvi testirao: „[hook]“. Srećno sa prodajom!",
];

/** Popunjava {firma}, {proizvod} i {ime} u šablonu poruke. */
export function fillMessage(template: string, t: MessageTarget) {
  return template
    .replaceAll("{firma}", t.name)
    .replaceAll("{proizvod}", t.product?.trim() || "vaš proizvod")
    .replaceAll("{ime}", t.contact_name?.trim() || "");
}

/** Poruka za follow-up prema broju dosadašnjih javljanja (1 → druga poruka itd.). */
export function followupMessage(followupCount: number, t: MessageTarget) {
  const tpl = FOLLOWUP_MESSAGES[Math.min(Math.max(followupCount, 1), FOLLOWUP_MESSAGES.length) - 1]!;
  return fillMessage(tpl, t);
}

/** Delovi u [zagradama] koje treba ručno popuniti pre slanja. */
export const unfilledParts = (text: string) => text.match(/\[[^\]]+\]/g) ?? [];

export function adLibraryUrl(name: string) {
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=RS&q=${encodeURIComponent(name)}&search_type=keyword_unordered`;
}
export function instagramHandle(value: string | null | undefined) {
  const v = (value ?? "").trim();
  if (!v) return "";
  const m = v.match(/instagram\.com\/([A-Za-z0-9._]+)/);
  return (m ? m[1]! : v).replace(/^@/, "");
}
/** Direktno otvara Instagram DM ako znamo nalog, inače Instagram pretragu. */
export function instagramDmUrl(instagram: string | null | undefined, name: string) {
  const h = instagramHandle(instagram);
  return h ? `https://ig.me/m/${h}` : `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(name)}`;
}
export function websiteUrl(site: string | null | undefined) {
  const s = (site ?? "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}
export function mailtoUrl(email: string, subject: string, body: string) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/* ───────────── Uvoz prospekata iz CSV-a ───────────── */

/** Jednostavan CSV parser (zarez ili tačka-zarez, navodnici, BOM). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (q) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

export type ProspectImport = { name: string; website: string | null; instagram: string | null; segment: string | null; priority: number | null; product: string | null; angle: string | null; notes: string | null; email: string | null };

const clean = (v: string | undefined) => {
  const s = (v ?? "").trim();
  return !s || s === "—" || s === "-" ? null : s;
};
/** Prepoznaje kolone po nazivu (Firma, Sajt, Instagram, Segment, Prioritet, Šta reklamiraju, Ugao, Napomena, Email). */
export function prospectsFromCsv(text: string): ProspectImport[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const h = header.map((x) => x.trim().toLowerCase());
  const col = (...keys: string[]) => h.findIndex((x) => keys.some((k) => x.startsWith(k)));
  const ix = { name: col("firma", "naziv", "name"), site: col("sajt", "website", "web"), ig: col("instagram"), seg: col("segment"), pri: col("prioritet", "priority"), prod: col("šta reklamiraju", "proizvod", "product"), angle: col("ugao", "angle"), note: col("napomena", "notes"), email: col("email", "mejl") };
  if (ix.name < 0) return [];
  return rows.map((r) => {
    const site = clean(r[ix.site]);
    const isIg = !!site && /instagram/i.test(site);
    const pri = Number.parseInt(r[ix.pri] ?? "", 10);
    const seg = clean(r[ix.seg]);
    return {
      name: (r[ix.name] ?? "").trim(),
      website: isIg ? null : site,
      instagram: clean(r[ix.ig]) ?? (isIg && site !== "instagram" ? site : null),
      segment: seg ? seg.slice(0, 1).toUpperCase() : null,
      priority: Number.isFinite(pri) ? pri : null,
      product: clean(r[ix.prod]),
      angle: clean(r[ix.angle]),
      notes: clean(r[ix.note]),
      email: clean(r[ix.email]),
    };
  }).filter((p) => p.name);
}
