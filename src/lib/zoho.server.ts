/**
 * Zoho Mail veza (samo na serveru). Ključevi aplikacije su u Lovable Secrets:
 * ZOHO_CLIENT_ID i ZOHO_CLIENT_SECRET (Zoho API Console → Self Client).
 * Refresh token korisnika čuva se u tabeli zoho_connections (čita je samo server).
 */
import { belgradeToday } from "@/lib/crm";
import { buildPipeline, crmUpdateFor, emailsIn, type MailFolder, type MailMessage, type PipelineClient } from "@/lib/mail-pipeline";

// Zoho ima odvojene centre podataka; nalog iz Srbije je obično na .eu.
const DCS = ["eu", "com", "in", "com.au", "jp", "ca", "sa", "com.cn"];
const DAY = 86_400_000;
const WINDOW_DAYS = 120;
const PIPELINE_STAGES = new Set(["prospect", "lead", "contacted", "call", "proposal"]);

export class ZohoError extends Error {}
/** Zoho server se ne može dostići (mreža, DNS, tajmaut) — nije greška u unosu korisnika. */
export class ZohoNetworkError extends ZohoError {}

/** fetch koji pri mrežnoj grešci kaže KOJU adresu nije mogao da dohvati i zašto (DNS, timeout…), uz jedan ponovni pokušaj. */
async function zfetch(url: string, init: RequestInit & { timeoutMs?: number }) {
  const host = new URL(url).host;
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs ?? 20_000) });
    } catch (e) {
      last = e;
    }
  }
  const err = last as { name?: string; message?: string; cause?: { code?: string; message?: string } };
  const why = err?.name === "TimeoutError" ? "nema odgovora (timeout)" : [err?.cause?.code, err?.cause?.message ?? err?.message].filter(Boolean).join(" ");
  throw new ZohoNetworkError(`Server ne može da se poveže sa ${host}: ${why || "mrežna greška"}`);
}

function appKeys() {
  const id = process.env["ZOHO_CLIENT_ID"];
  const secret = process.env["ZOHO_CLIENT_SECRET"];
  if (!id || !secret) throw new ZohoError("Zoho nije podešen: dodaj ZOHO_CLIENT_ID i ZOHO_CLIENT_SECRET u Lovable → Secrets.");
  return { id, secret };
}

async function tokenRequest(dc: string, params: Record<string, string>) {
  const res = await zfetch(`https://accounts.zoho.${dc}/oauth/v2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
    timeoutMs: 15_000,
  });
  return (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; api_domain?: string; error?: string };
}

/** Jednokratni kod iz Zoho Self Client-a menja za trajni refresh token. Probamo sve centre podataka. */
export async function exchangeCode(code: string) {
  const { id, secret } = appKeys();
  const errors: string[] = [];
  let reachable = false;
  for (const dc of DCS) {
    let r: Awaited<ReturnType<typeof tokenRequest>>;
    try {
      r = await tokenRequest(dc, { grant_type: "authorization_code", client_id: id, client_secret: secret, code: code.trim() });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
      continue; // ovaj centar nije dostupan, probaj sledeći
    }
    reachable = true;
    if (r.refresh_token && r.access_token) {
      const fromApi = /zohoapis\.([a-z.]+)$/.exec(r.api_domain ?? "")?.[1];
      return { refreshToken: r.refresh_token, accessToken: r.access_token, dc: fromApi ?? dc };
    }
    if (r.error === "invalid_code") {
      throw new ZohoError("Kod nije prihvaćen: ističe posle 10 minuta i važi samo jednom. Napravi novi kod u Zoho API Console i odmah ga nalepi.");
    }
    errors.push(`${dc}: ${r.error ?? "nepoznata greška"}`);
  }
  if (!reachable) throw new ZohoNetworkError(`Zoho server se ne može dostići. Proveri internet i pokušaj ponovo za minut. (${errors[0] ?? "mrežna greška"})`);
  throw new ZohoError(`Zoho nije prihvatio kod (${errors.join("; ")}). Proveri ZOHO_CLIENT_ID i ZOHO_CLIENT_SECRET.`);
}

export async function accessToken(refreshToken: string, dc: string) {
  const { id, secret } = appKeys();
  const r = await tokenRequest(dc, { grant_type: "refresh_token", client_id: id, client_secret: secret, refresh_token: refreshToken });
  if (!r.access_token) throw new ZohoError(`Zoho veza ne radi (${r.error ?? "nema tokena"}). Poveži Zoho ponovo.`);
  return r.access_token;
}

async function api<T>(dc: string, token: string, path: string): Promise<T> {
  const res = await zfetch(`https://mail.zoho.${dc}/api${path}`, { headers: { authorization: `Zoho-oauthtoken ${token}`, accept: "application/json" } });
  const body = (await res.json().catch(() => null)) as { data?: T; status?: { code?: number; description?: string } } | null;
  if (!res.ok || !body) throw new ZohoError(`Zoho Mail API ${path.split("?")[0]}: ${res.status} ${body?.status?.description ?? ""}`.trim());
  return body.data as T;
}

type ZohoAccount = { accountId: string; primaryEmailAddress?: string; mailboxAddress?: string; incomingUsername?: string; isDefaultAccount?: boolean; emailAlias?: string[]; emailAddress?: ({ mailId?: string } | string)[]; sendMailDetails?: { fromAddress?: string }[] };

export async function mailAccount(dc: string, token: string) {
  const list = await api<ZohoAccount[] | ZohoAccount>(dc, token, "/accounts");
  const accounts = Array.isArray(list) ? list : [list];
  const acc = accounts.find((a) => a.isDefaultAccount) ?? accounts[0];
  if (!acc?.accountId) throw new ZohoError("Zoho nije vratio nijedan mejl nalog.");
  const addresses = new Set<string>();
  for (const a of accounts) {
    for (const v of [a.primaryEmailAddress, a.mailboxAddress, a.incomingUsername, ...(a.emailAlias ?? []), ...(a.emailAddress ?? []).map((e) => (typeof e === "string" ? e : e.mailId)), ...(a.sendMailDetails ?? []).map((s) => s.fromAddress)]) {
      for (const e of emailsIn(v ?? "")) addresses.add(e);
    }
  }
  return { accountId: String(acc.accountId), email: acc.primaryEmailAddress ?? acc.mailboxAddress ?? [...addresses][0] ?? null, aliases: [...addresses] };
}

type ZohoFolder = { folderId: string; folderName: string; folderType: string };
type ZohoMessage = { messageId: string; threadId?: string; fromAddress?: string; sender?: string; toAddress?: string; ccAddress?: string; subject?: string; summary?: string; receivedTime?: string | number; sentDateInGMT?: string | number };

async function folderMessages(dc: string, token: string, accountId: string, folder: ZohoFolder, kind: MailFolder, since: number) {
  const out: MailMessage[] = [];
  for (let page = 0, start = 1; page < 10; page++, start += 200) {
    const list = await api<ZohoMessage[]>(dc, token, `/accounts/${accountId}/messages/view?folderId=${folder.folderId}&start=${start}&limit=200&includeto=true&sortorder=false`);
    if (!Array.isArray(list) || !list.length) break;
    let oldest = Infinity;
    for (const m of list) {
      const time = Number(m.receivedTime ?? m.sentDateInGMT ?? 0);
      oldest = Math.min(oldest, time);
      if (time < since) continue;
      out.push({
        id: String(m.messageId),
        threadId: m.threadId ? String(m.threadId) : null,
        folder: kind,
        from: emailsIn(m.fromAddress ?? m.sender)[0] ?? "",
        to: emailsIn(m.toAddress),
        cc: emailsIn(m.ccAddress),
        subject: m.subject ?? "",
        summary: m.summary ?? "",
        time,
      });
    }
    if (list.length < 200 || oldest < since) break;
  }
  return out;
}

export async function fetchMailbox(dc: string, token: string, accountId: string, now = Date.now()) {
  const since = now - WINDOW_DAYS * DAY;
  const folders = await api<ZohoFolder[]>(dc, token, `/accounts/${accountId}/folders`);
  const pick: [ZohoFolder, MailFolder][] = [];
  for (const f of folders ?? []) {
    if (f.folderType === "Inbox") pick.push([f, "in"]);
    else if (f.folderType === "Sent") pick.push([f, "sent"]);
    else if (f.folderType === "Drafts") pick.push([f, "draft"]);
  }
  const all = await Promise.all(pick.map(([f, k]) => folderMessages(dc, token, accountId, f, k, since)));
  return all.flat();
}

type Db = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type ClientRow = PipelineClient & { user_id: string; archived: boolean; followup_count: number; last_contact_date: string | null; next_contact_date: string | null; contact_channel: string | null };

/** Cela sinhronizacija za jednog korisnika: Zoho → email_pipeline → leadovi, aktivnosti i zadaci. */
export async function syncUser(db: Db, userId: string, now = Date.now()) {
  const { data: conn } = await db.from("zoho_connections").select("*").eq("user_id", userId).maybeSingle();
  if (!conn) throw new ZohoError("Zoho nije povezan.");
  try {
    const token = await accessToken(conn.refresh_token, conn.dc);
    const account = conn.account_id ? { accountId: conn.account_id, aliases: conn.aliases ?? [], email: conn.email } : await mailAccount(conn.dc, token);
    const messages = await fetchMailbox(conn.dc, token, account.accountId, now);
    const result = await applyPipeline(db, userId, messages, account.aliases.length ? account.aliases : [account.email].filter(Boolean), now);
    await db.from("zoho_connections").update({ last_sync_at: new Date(now).toISOString(), last_error: null, account_id: account.accountId, email: account.email, aliases: account.aliases }).eq("user_id", userId);
    return { ...result, messages: messages.length };
  } catch (e) {
    await db.from("zoho_connections").update({ last_error: e instanceof Error ? e.message : String(e) }).eq("user_id", userId);
    throw e;
  }
}

export async function applyPipeline(db: Db, userId: string, messages: MailMessage[], own: string[], now: number) {
  const today = belgradeToday(new Date(now));
  const { data: clientRows } = await db.from("clients").select("id,user_id,name,email,website,stage,priority,ads_active,archived,followup_count,last_contact_date,next_contact_date,contact_channel").eq("user_id", userId);
  const clients = ((clientRows ?? []) as ClientRow[]).filter((c) => !c.archived);
  const { data: existingRows } = await db.from("email_pipeline").select("email,client_id,last_in_at").eq("user_id", userId);
  const existing = new Map<string, { client_id: string | null; last_in_at: string | null }>(((existingRows ?? []) as { email: string; client_id: string | null; last_in_at: string | null }[]).map((r) => [r.email, r]));

  const contacts = buildPipeline(messages, own, clients, now);
  const iso = (t: number | null) => (t ? new Date(t).toISOString() : null);
  const rows = contacts.map((c) => ({
    user_id: userId, email: c.email, client_id: c.clientId ?? existing.get(c.email)?.client_id ?? null,
    company: c.company, display_name: c.displayName, source: c.source, status: c.status, score: c.score, sentiment: c.sentiment,
    sent_count: c.sentCount, in_count: c.inCount, drafts_pending: c.draftsPending,
    first_sent_at: iso(c.firstSentAt), last_sent_at: iso(c.lastSentAt), last_in_at: iso(c.lastInAt),
    last_in_summary: c.lastInSummary, last_subject: c.lastSubject, phone: c.formPhone, updated_at: new Date(now).toISOString(),
  }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from("email_pipeline").upsert(rows.slice(i, i + 200), { onConflict: "user_id,email" });
    if (error) throw new ZohoError(`Upis u bazu nije uspeo: ${error.message}`);
  }

  // Leadovi u CRM-u: broj javljanja, datum kontakta, faza, sledeći korak; nov odgovor -> aktivnost i zadatak.
  const { data: openTasks } = await db.from("tasks").select("title").eq("user_id", userId).eq("done", false);
  const openTitles = new Set(((openTasks ?? []) as { title: string }[]).map((t) => t.title));
  let updated = 0, replies = 0, tasks = 0;
  for (const [i, c] of contacts.entries()) {
    const clientId = rows[i]!.client_id;
    const client = clients.find((x) => x.id === clientId);
    if (!client || !PIPELINE_STAGES.has(client.stage)) continue;
    const values = crmUpdateFor(c, client, today);
    if (Object.keys(values).length) {
      await db.from("clients").update(values).eq("id", client.id);
      updated++;
    }
    const prevIn = existing.get(c.email)?.last_in_at;
    const isNewReply = c.lastInAt && c.inCount > 0 && (!prevIn || Date.parse(prevIn) < c.lastInAt);
    if (isNewReply) {
      replies++;
      await db.from("client_activities").insert({ user_id: userId, client_id: client.id, kind: "email", activity_date: new Date(c.lastInAt!).toISOString().slice(0, 10), summary: `Odgovor mejlom: ${c.lastInSummary ?? ""}`.slice(0, 1000) });
    }
    if (c.status === "hot" || c.status === "form") {
      const title = `Odgovori na mejl: ${client.name}`;
      if (!openTitles.has(title)) {
        await db.from("tasks").insert({ user_id: userId, client_id: client.id, title, due_date: today, status: "open", done: false });
        openTitles.add(title);
        tasks++;
      }
    }
  }
  return { contacts: contacts.length, linked: rows.filter((r) => r.client_id).length, updated, replies, tasks };
}
