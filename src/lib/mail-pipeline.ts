/**
 * Mejl pipeline: od poslatih i primljenih mejlova pravi listu kontakata sa statusom i skorom.
 * Čista logika bez mreže (server je puni porukama iz Zoho Mail-a), da bi mogla da se testira.
 */
import { decodeHtml } from "@/lib/prospect-link";

export type MailFolder = "in" | "sent" | "draft";
export type MailMessage = {
  id: string;
  threadId: string | null;
  folder: MailFolder;
  from: string;
  to: string[];
  cc: string[];
  subject: string;
  summary: string;
  time: number; // ms
};

export type PipelineStatus = "hot" | "form" | "warm" | "replied" | "followup" | "waiting" | "cold" | "declined" | "bounced";
export type Sentiment = "interested" | "negative" | "neutral" | null;

export type PipelineContact = {
  email: string;
  company: string | null;
  displayName: string | null;
  source: "outreach" | "form";
  status: PipelineStatus;
  score: number;
  sentiment: Sentiment;
  sentCount: number;
  inCount: number;
  draftsPending: number;
  firstSentAt: number | null;
  lastSentAt: number | null;
  lastInAt: number | null;
  lastInSummary: string | null;
  lastSubject: string | null;
  formPhone: string | null;
  clientId: string | null;
};

export type PipelineClient = { id: string; name: string; email: string | null; website: string | null; stage: string; priority: number | null; ads_active?: number | null };

export const STATUS_LABEL: Record<PipelineStatus, string> = {
  hot: "Odgovorio, na tebi je red",
  form: "Upit sa sajta",
  warm: "Zainteresovan, čeka se njihov odgovor",
  replied: "Odgovorio",
  followup: "Vreme za follow-up",
  waiting: "Čeka se odgovor",
  cold: "Ne odgovara",
  declined: "Odbio",
  bounced: "Mejl se vratio",
};

const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "me.com", "ymail.com", "mts.rs", "eunet.rs", "open.telekom.rs", "sbb.rs", "orion.rs", "beotel.net", "yandex.com", "proton.me", "protonmail.com", "gmx.com", "aol.com", "msn.com"]);
const NOISE_DOMAINS = /(mail-tester\.com|cal\.com|zohoaccounts|zoho\.com$|zoho\.eu$|google\.com$|microsoft\.com$|facebookmail\.com|meta\.com$)/i;
const NOISE_FROM = /^(no-?reply|noreply|notifications?|newsletter|dmarc|postmaster|support@zoho)/i;
const BOUNCE_FROM = /^(mailer-daemon|postmaster)@/i;
const AUTO_REPLY = /(out of office|automatic reply|auto-?reply|automatski odgovor|odsutan|odsutna|na godišnjem odmoru|na godisnjem odmoru|autoreply)/i;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
export const emailsIn = (s: string | null | undefined) => (decodeHtml(s ?? "").match(EMAIL_RE) ?? []).map((e) => e.toLowerCase());
const domainOf = (e: string) => e.split("@")[1] ?? "";
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj");

/** "RE: Fwd: Kratko pitanje za La-Lu" -> "kratko pitanje za la-lu" */
export function threadSubject(subject: string) {
  return fold(decodeHtml(subject)).replace(/^\s*((re|fwd?|aw|odg|sv)\s*(\[\d+\])?\s*:\s*)+/i, "").replace(/\s+/g, " ").trim();
}

/** Ime firme iz naslova tipa "Kratko pitanje za Floridu" / "Pitanje za Anita Obuća". */
export function companyFromSubject(subject: string) {
  const s = decodeHtml(subject).replace(/^\s*((re|fwd?|aw)\s*:\s*)+/i, "").trim();
  const m = /(?:pitanje|ideja|predlog|saradnja|ponuda)\s+za\s+(.{2,60})$/i.exec(s);
  return m ? m[1]!.trim() : null;
}

const INTERESTED = [
  /po[sš]aljite/, /mo[zž]ete (nam |mi )?(poslati|dostaviti|posla[tl]i)/, /dostavite/, /zanima nas/, /zainteresovan[ia]? smo/,
  /cenovnik/, /koliko ko[sš]ta/, /kolika (je )?cena/, /pozovite/, /da se [cč]ujemo/, /sastan/, /termin/, /mo[zž]emo da (se )?(vidimo|[cč]ujemo|razgovaramo)/,
  /\binterested\b/, /\bsend (me|us)\b/, /\bschedule\b/, /\bcall\b/,
];
const NEGATIVE = [
  /ne,? hvala/, /nismo zainteresovan/, /nisam zainteresovan/, /ne zanima/, /nije nam potreb/, /ne treba nam/, /ne trebaju nam/,
  /zadovoljni (smo|sa|svojim)/, /kapacitet/, /trenutno nam ne/, /ne planiramo/, /ne pi[sš]ite/, /skinite (nas|me)/, /odjav/,
  /not interested/, /no thanks/, /unsubscribe/, /remove (me|us)/,
];

/** Ton odgovora. Interesovanje pobeđuje ("imamo agenciju, ali pošaljite ponudu" je zainteresovan). */
export function sentimentOf(texts: string[]): Sentiment {
  const t = texts.map((x) => fold(decodeHtml(x))).filter(Boolean);
  if (!t.length) return null;
  if (t.some((x) => INTERESTED.some((r) => r.test(x)))) return "interested";
  if (t.some((x) => NEGATIVE.some((r) => r.test(x)))) return "negative";
  return "neutral";
}

/** Samo novi deo odgovora, bez citiranog starog mejla. */
export function replyText(summary: string) {
  const s = decodeHtml(summary).replace(/\s+/g, " ");
  const cut = s.search(/(\bOn .{5,80} wrote\b|\bFrom:\s|\bSent:\s|\b(pon|uto|sre|[cč]et|pet|sub|ned|пон|уто|сре|чет|пет|суб|нед)[.,].{3,80}(napisao|написао)|-----Original|Aleksandar Petrovi[cć] <)/i);
  return (cut > 0 ? s.slice(0, cut) : s).trim();
}

/** Upit sa sajta: mejl forme sa "Name: … Email: … Phone: …" u telu. */
export function parseFormLead(m: MailMessage, own: Set<string>) {
  if (!own.has(m.from)) return null;
  const s = decodeHtml(m.summary);
  const email = /\bE-?mail:\s*([^\s<>]+@[^\s<>]+\.[A-Za-z]{2,})/i.exec(s)?.[1]?.toLowerCase();
  if (!email || own.has(email)) return null;
  const name = /\b(?:Name|Ime):\s*(.+?)\s+(?:E-?mail|Phone|Telefon):/i.exec(s)?.[1]?.trim() ?? null;
  const phone = /\b(?:Phone|Telefon):\s*([+\d][\d\s/-]{5,})/i.exec(s)?.[1]?.trim() ?? null;
  const company = /\b(?:Firma \/ brend|Firma|Sajt ili Instagram):\s*(.+?)\s+(?:Paket|Running|Postoje|Poruka|Phone|$)/i.exec(s)?.[1]?.trim() ?? null;
  return { email, name, phone, company };
}

const DAY = 86_400_000;
const daysBetween = (a: number, b: number) => Math.floor((b - a) / DAY);

function normName(s: string) {
  return fold(s).replace(/\b(doo|d\.o\.o\.|shop|online|rs|srbija)\b/g, "").replace(/[^a-z0-9]/g, "");
}
/** Da li ime iz naslova ("Floridu", "Gloriju stil") odgovara imenu klijenta ("Florida", "Glorija Stil"). Srpski padeži menjaju kraj reči. */
export function sameCompany(a: string, b: string) {
  const x = normName(a), y = normName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // reč po reč: srpski padeži menjaju samo kraj reči (Floridu/Florida, Gloriju stil/Glorija stil)
  const words = (s: string) => fold(s).replace(/\b(doo|shop|online|srbija)\b/g, " ").split(/[^a-z0-9]+/).filter(Boolean);
  const wa = words(a), wb = words(b);
  if (!wa.length || wa.length !== wb.length) return false;
  return wa.every((w, i) => {
    const v = wb[i]!;
    if (w === v) return true;
    let k = 0;
    while (k < w.length && k < v.length && w[k] === v[k]) k++;
    return k >= 4 && k >= Math.max(w.length, v.length) - 2;
  });
}

export function matchClient(email: string, company: string | null, clients: PipelineClient[]) {
  const byEmail = clients.find((c) => emailsIn(c.email).includes(email));
  if (byEmail) return byEmail;
  const d = domainOf(email);
  if (d && !FREE_MAIL.has(d)) {
    const byDomain = clients.find((c) => {
      const site = (c.website ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
      return site === d || emailsIn(c.email).some((e) => domainOf(e) === d);
    });
    if (byDomain) return byDomain;
  }
  if (company) return clients.find((c) => sameCompany(c.name, company)) ?? null;
  return null;
}

/**
 * Glavna funkcija: grupiše poruke po kontaktu kome si ti pisao (ili koji je poslao upit sa sajta),
 * prepozna odgovore (po adresi, niti, naslovu ili domenu), vraćene mejlove i nacrte, pa da status i skor.
 */
export function buildPipeline(messages: MailMessage[], ownAddresses: string[], clients: PipelineClient[], now: number): PipelineContact[] {
  const own = new Set(ownAddresses.map((a) => a.toLowerCase()));
  const ownDomains = new Set([...own].map(domainOf).filter((d) => !FREE_MAIL.has(d)));
  const isOwn = (e: string) => own.has(e) || ownDomains.has(domainOf(e));
  const sorted = [...messages].sort((a, b) => a.time - b.time);

  type Acc = { email: string; company: string | null; displayName: string | null; source: "outreach" | "form"; sent: MailMessage[]; ins: MailMessage[]; drafts: MailMessage[]; bounced: boolean; formPhone: string | null; firstAt: number };
  const contacts = new Map<string, Acc>();
  const bySubject = new Map<string, string>();
  const byThread = new Map<string, string>();
  const byDomain = new Map<string, string>();
  const ensure = (email: string, init: Partial<Acc>, at: number) => {
    let c = contacts.get(email);
    if (!c) {
      c = { email, company: null, displayName: null, source: "outreach", sent: [], ins: [], drafts: [], bounced: false, formPhone: null, firstAt: at, ...init };
      contacts.set(email, c);
    }
    return c;
  };

  // 1. Kontakti: kome si ti pisao (prvi primalac, ne tvoje adrese) i upiti sa sajta.
  for (const m of sorted) {
    const form = parseFormLead(m, own);
    if (form && (m.folder === "in" || m.folder === "sent")) {
      const c = ensure(form.email, { source: "form", displayName: form.name, company: form.company, formPhone: form.phone }, m.time);
      if (c.source === "form" && !c.ins.includes(m)) c.ins.push({ ...m, summary: `Upit sa sajta${form.name ? ` od ${form.name}` : ""}` });
      continue;
    }
    if (m.folder === "in" || !own.has(m.from)) continue;
    const subj = threadSubject(m.subject);
    if (/^(fwd?|test|proba)\b/i.test(fold(decodeHtml(m.subject))) || !subj) continue;
    const target = m.to.find((e) => !isOwn(e) && !NOISE_DOMAINS.test(domainOf(e)) && !BOUNCE_FROM.test(e));
    if (!target) continue;
    const c = ensure(target, { company: companyFromSubject(m.subject) }, m.time);
    if (!c.company) c.company = companyFromSubject(m.subject);
    (m.folder === "sent" ? c.sent : c.drafts).push(m);
    bySubject.set(subj, target);
    if (m.threadId) byThread.set(m.threadId, target);
    if (!FREE_MAIL.has(domainOf(target))) byDomain.set(domainOf(target), target);
  }

  // 2. Dolazni mejlovi: odgovori i vraćeni mejlovi.
  for (const m of sorted) {
    if (m.folder !== "in" || isOwn(m.from)) continue;
    if (BOUNCE_FROM.test(m.from)) {
      for (const e of emailsIn(m.summary)) { const c = contacts.get(e); if (c) c.bounced = true; }
      continue;
    }
    if (NOISE_FROM.test(m.from)) continue;
    const key = contacts.has(m.from) ? m.from
      : (m.threadId && byThread.get(m.threadId)) || bySubject.get(threadSubject(m.subject)) || byDomain.get(domainOf(m.from));
    const c = key ? contacts.get(key) : undefined;
    if (!c || AUTO_REPLY.test(`${m.subject} ${m.summary}`)) continue;
    c.ins.push(m);
  }

  const out: PipelineContact[] = [];
  for (const c of contacts.values()) {
    if (!c.sent.length && c.source !== "form") continue; // samo nacrti, ništa poslato
    const realIns = c.ins.filter((m) => !m.summary.startsWith("Upit sa sajta"));
    const lastSent = c.sent.at(-1)?.time ?? null;
    const lastIn = c.ins.at(-1)?.time ?? null;
    const sentiment = sentimentOf(realIns.map((m) => replyText(m.summary)));
    const draftsPending = c.drafts.filter((d) => !lastSent || d.time > lastSent).length;
    const sentCount = c.sent.length;
    const sinceSent = lastSent ? daysBetween(lastSent, now) : 0;

    let status: PipelineStatus;
    if (c.bounced && !realIns.length) status = "bounced";
    else if (sentiment === "negative") status = "declined";
    else if (c.source === "form" && (!lastSent || (lastIn ?? 0) > lastSent)) status = "form";
    else if (lastIn && (!lastSent || lastIn > lastSent) && sentiment !== null) status = "hot";
    else if (sentiment === "interested") status = "warm";
    else if (realIns.length) status = "replied";
    else if (sentCount >= 4 || sinceSent > 30) status = "cold";
    else if (sinceSent >= (sentCount <= 1 ? 3 : sentCount === 2 ? 4 : 7)) status = "followup";
    else status = "waiting";

    const client = matchClient(c.email, c.company ?? c.displayName, clients);
    const base: Record<PipelineStatus, number> = { hot: 92, form: 88, warm: 76, replied: 60, followup: 42, waiting: 30, cold: 14, declined: 5, bounced: 0 };
    let score = base[status];
    if (status === "hot" || status === "form") score += Math.max(0, 6 - daysBetween(lastIn ?? now, now)); // svež odgovor
    if (status === "warm" && sinceSent >= 5) score += 6; // predugo čeka, javi se
    if (status === "followup" && draftsPending) score += 4;
    if (status !== "declined" && status !== "bounced" && client) {
      if (client.priority === 1) score += 4;
      if (client.ads_active) score += Math.min(4, Math.ceil(client.ads_active / 5));
    }

    out.push({
      email: c.email,
      company: c.company ?? (client?.name ?? null),
      displayName: c.displayName,
      source: c.source,
      status,
      score: Math.max(0, Math.min(100, score)),
      sentiment,
      sentCount,
      inCount: realIns.length,
      draftsPending,
      firstSentAt: c.sent[0]?.time ?? null,
      lastSentAt: lastSent,
      lastInAt: lastIn,
      lastInSummary: c.ins.length ? replyText(c.ins.at(-1)!.summary).slice(0, 400) : null,
      lastSubject: (c.ins.at(-1) ?? c.sent.at(-1))?.subject ? decodeHtml((c.ins.at(-1) ?? c.sent.at(-1))!.subject) : null,
      formPhone: c.formPhone,
      clientId: client?.id ?? null,
    });
  }
  return out.sort((a, b) => b.score - a.score || (b.lastInAt ?? b.lastSentAt ?? 0) - (a.lastInAt ?? a.lastSentAt ?? 0));
}

/** Šta CRM treba da uradi za kontakt povezan sa klijentom/leadom (posle sinhronizacije). */
export function crmUpdateFor(contact: PipelineContact, client: { stage: string; followup_count: number; last_contact_date: string | null; next_contact_date: string | null; contact_channel: string | null }, today: string) {
  const values: Record<string, unknown> = {};
  if (contact.sentCount > Number(client.followup_count ?? 0)) values["followup_count"] = contact.sentCount;
  const lastSentDay = contact.lastSentAt ? new Date(contact.lastSentAt).toISOString().slice(0, 10) : null;
  if (lastSentDay && (!client.last_contact_date || client.last_contact_date.slice(0, 10) < lastSentDay)) values["last_contact_date"] = lastSentDay;
  if (!client.contact_channel && contact.sentCount) values["contact_channel"] = "email";
  if ((client.stage === "prospect" || client.stage === "lead") && contact.sentCount) values["stage"] = "contacted";
  if (contact.status === "hot" || contact.status === "form") {
    values["next_contact_date"] = today;
    values["next_step"] = "Odgovori na mejl";
  } else if ((contact.status === "followup" || contact.status === "waiting" || contact.status === "warm") && contact.lastSentAt) {
    const n = contact.sentCount <= 1 ? 3 : contact.sentCount === 2 ? 4 : 7;
    const due = new Date(contact.lastSentAt + n * DAY).toISOString().slice(0, 10);
    if (!client.next_contact_date || client.next_contact_date.slice(0, 10) < due) {
      values["next_contact_date"] = due;
      values["next_step"] = contact.status === "warm" ? "Follow-up: pitaj šta misle o primerima" : "Follow-up mejl";
    }
  }
  return values;
}
