/**
 * Pravljenje prospekta iz jednog linka (Facebook stranica, Instagram nalog, sajt ili Ad Library).
 * Ovde je samo čista logika (bez mreže), da može da se testira; server ruta /api/prospect/link
 * preuzme stranicu i pozove parseProspectPage.
 */

export type LinkKind = "facebook" | "instagram" | "adlibrary" | "website";
export type ParsedLink = { kind: LinkKind; url: string; handle: string | null; pageId: string | null };

export type ProspectDraft = {
  name: string;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  email: string | null;
  phone: string | null;
  product: string | null;
  notes: string | null;
  source: string;
};

/** Delovi putanje na FB/IG koji nisu ime naloga. */
const NOT_HANDLE = new Set(["pages", "pg", "people", "profile.php", "p", "reel", "reels", "stories", "explore", "watch", "groups", "events", "ads", "share", "sharer", "home.php", "login", "accounts", "tv", "about", "photos", "videos", "posts"]);

export function parseLink(input: string): ParsedLink | null {
  const raw = input.trim();
  if (!raw) return null;
  // "@nalog" tretiramo kao Instagram
  if (/^@[A-Za-z0-9._]+$/.test(raw)) return { kind: "instagram", url: `https://www.instagram.com/${raw.slice(1)}/`, handle: raw.slice(1), pageId: null };
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (!u.hostname.includes(".")) return null;
  const host = u.hostname.replace(/^(www|m|web|mbasic|l)\./, "").toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);

  if (host === "facebook.com" || host === "fb.com" || host === "fb.me") {
    if (parts[0] === "ads" && parts[1] === "library") {
      const pageId = u.searchParams.get("view_all_page_id") ?? u.searchParams.get("id");
      return { kind: "adlibrary", url: u.toString(), handle: null, pageId: pageId && /^\d+$/.test(pageId) ? pageId : null };
    }
    const id = u.searchParams.get("id");
    if (parts[0] === "profile.php" && id) return { kind: "facebook", url: `https://www.facebook.com/profile.php?id=${id}`, handle: null, pageId: id };
    // facebook.com/pages/Ime-Firme/123456 ili facebook.com/p/Ime-Firme-123456/
    if ((parts[0] === "pages" || parts[0] === "p") && parts[1]) {
      const pid = parts[2] && /^\d+$/.test(parts[2]) ? parts[2] : parts[1].match(/-(\d{6,})$/)?.[1] ?? null;
      const slug = pid ? parts[1].replace(new RegExp(`-?${pid}$`), "") : parts[1];
      return { kind: "facebook", url: `https://www.facebook.com/${parts.slice(0, 3).join("/")}`, handle: slug, pageId: pid };
    }
    const handle = parts[0] && !NOT_HANDLE.has(parts[0].toLowerCase()) ? parts[0] : null;
    return { kind: "facebook", url: handle ? `https://www.facebook.com/${handle}` : u.toString(), handle, pageId: handle && /^\d+$/.test(handle) ? handle : null };
  }
  if (host === "instagram.com" || host === "instagr.am") {
    const handle = parts[0] && !NOT_HANDLE.has(parts[0].toLowerCase()) ? parts[0] : null;
    return { kind: "instagram", url: handle ? `https://www.instagram.com/${handle}/` : u.toString(), handle, pageId: null };
  }
  u.hash = "";
  return { kind: "website", url: u.toString(), handle: null, pageId: null };
}

/** "lumen.kozmetika" / "LumenKozmetika" / "lumen-kozmetika-bg" -> "Lumen Kozmetika Bg" */
export function nameFromHandle(handle: string) {
  const words = decodeURIComponent(handle)
    .replace(/[._\-+]+/g, " ")
    .replace(/([a-zčćšžđ])([A-ZČĆŠŽĐ])/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.map((w) => (w.length <= 3 && /^[a-z]+$/.test(w) && words.length > 1 && /^(rs|bg|ns|doo|shop)$/.test(w) ? w.toUpperCase() : w[0]!.toUpperCase() + w.slice(1))).join(" ");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeHtml(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Vrednosti <meta property|name="..." content="..."> i <title>. */
export function readMeta(html: string) {
  const meta: Record<string, string> = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = /\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? /\bcontent\s*=\s*'([^']*)'/i.exec(tag)?.[1];
    if (key && content != null && !(key in meta)) meta[key] = decodeHtml(content).trim();
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  if (title && !meta["title"]) meta["title"] = decodeHtml(title).trim();
  return meta;
}

/** Skida " | Facebook", " - Početna", " • Instagram photos and videos" i sl. */
export function cleanTitle(title: string) {
  return title
    .replace(/\s*\(@[^)]+\)\s*[•·|].*$/i, "")
    .replace(/\s*[•·|–-]\s*(Instagram|Facebook)\b.*$/i, "")
    .replace(/\s*[|–-]\s*(Home|Početna|Pocetna|Naslovna|Početna strana)\s*$/i, "")
    .replace(/\s*[|–-]\s*(Facebook|Instagram)\s*$/i, "")
    .replace(/\s*\(@[^)]+\)\s*$/, "")
    .trim();
}

const BAD_TITLE = /^(facebook|instagram|log ?in|prijavi se|log into facebook|error|page not found|content not found|sadržaj nije dostupan)\b/i;
/** Tekstovi Facebook/Instagram stranice za prijavu, na engleskom i srpskom (latinica i ćirilica). */
const LOGIN_TEXT = /(log ?in|log into|sign ?up|sign in|create (new )?account|prijav|registr|napravi(te)? nalog|пријав|региструј|uloguj|ulogujte|continue|nastavi(te)? na|you must log in|morate se prijaviti|this content isn'?t available|sadržaj (trenutno )?nije dostupan|page isn'?t available|stranica nije dostupna)/i;
/** Da li naslov/ime liči na stranicu za prijavu ili grešku, a ne na ime firme. */
export const isLoginText = (s: string | null | undefined) => !!s && (BAD_TITLE.test(s.trim()) || LOGIN_TEXT.test(s));
/** Da li je cela stranica zid za prijavu (Facebook ili Instagram traži nalog). */
export const isLoginWall = (html: string) => /id=["']login_form["']|name=["']login["']|action=["'][^"']*\/login|\/accounts\/login|checkpoint\//i.test(html);
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const IGNORE_EMAIL = /(example\.|sentry|wixpress|@2x|\.png|\.jpg|\.webp|\.svg|domain\.com|email\.com)/i;

/** Linkovi i kontakti koje sajt obično ima u futeru. */
export function findContacts(html: string) {
  const ig = html.match(/instagram\.com\/([A-Za-z0-9._]{2,30})/gi)?.map((m) => m.split("/").pop()!).find((h) => !NOT_HANDLE.has(h.toLowerCase())) ?? null;
  const fbHandle = html.match(/facebook\.com\/([A-Za-z0-9.\-]{2,80})/gi)?.map((m) => m.split("/").pop()!).find((h) => !NOT_HANDLE.has(h.toLowerCase()) && !/^(sharer|tr|plugins|dialog|v\d|2008)/i.test(h)) ?? null;
  const mailto = /mailto:([^"'?\s>]+)/i.exec(html)?.[1];
  const email = (mailto && !IGNORE_EMAIL.test(mailto) ? mailto : (html.replace(/<script[\s\S]*?<\/script>/gi, "").match(EMAIL) ?? []).find((e) => !IGNORE_EMAIL.test(e))) ?? null;
  const tel = /href=["']tel:([+\d\s()/-]{6,})["']/i.exec(html)?.[1]?.trim() ?? null;
  return { instagram: ig, facebook: fbHandle ? `https://www.facebook.com/${fbHandle}` : null, email: email ? decodeURIComponent(email).toLowerCase() : null, phone: tel };
}

/** Iz FB opisa "Lumen. 12.345 likes · 40 talking about this. Prirodna kozmetika…" vadi broj pratilaca i ostatak. */
export function splitFacebookDescription(desc: string) {
  const fans = /(\d[\d.,\s]*[KkMm]?)\s*(likes|followers|sviđanja|pratilaca|pratioca|osoba prati)/i.exec(desc);
  const rest = desc
    .replace(/^[^.]*?[\d.,\s]+[KkMm]?\s*(likes|followers|sviđanja|pratilaca|pratioca)[^.]*\.\s*/i, "")
    .replace(/[\d.,\s]+[KkMm]?\s*(talking about this|were here|osoba govori o ovome)[^.]*\.?\s*/gi, "")
    .trim();
  return { fans: fans ? `${fans[1]!.trim()} ${fans[2]}` : null, about: rest || null };
}

const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s) : null);

/**
 * Sklapa nacrt prospekta iz linka i (ako je server uspeo da je preuzme) HTML-a stranice.
 * Bez HTML-a (npr. Facebook je tražio prijavu) i dalje vraća ime iz linka i sam link.
 */
export function parseProspectPage(link: ParsedLink, html: string | null): ProspectDraft {
  const meta = html ? readMeta(html) : {};
  const contacts = html && link.kind === "website" ? findContacts(html) : { instagram: null, facebook: null, email: null, phone: null };
  const rawTitle = meta["og:title"] ?? meta["twitter:title"] ?? meta["og:site_name"] ?? meta["title"] ?? "";
  const title = cleanTitle(rawTitle);
  const wall = !!html && link.kind !== "website" && isLoginWall(html) && !meta["og:title"];
  const usableTitle = title && !wall && !isLoginText(title) ? title : "";
  const rawDescription = meta["og:description"] ?? meta["description"] ?? meta["twitter:description"] ?? "";
  const description = wall || isLoginText(rawDescription.slice(0, 120)) ? "" : rawDescription;

  let name = usableTitle;
  if (link.kind === "website") name = meta["og:site_name"] && !isLoginText(meta["og:site_name"]) ? meta["og:site_name"] : usableTitle.split(/\s+[|–-]\s+/)[0] ?? "";
  if (!name && link.handle) name = nameFromHandle(link.handle);
  if (!name && link.pageId) name = `Facebook stranica ${link.pageId}`;
  if (!name) name = "Novi prospekt";
  if (!name && link.kind === "website") name = nameFromHandle(new URL(link.url).hostname.replace(/^www\./, "").split(".")[0] ?? "");

  let product: string | null = null;
  const notes: string[] = [];
  if (link.kind === "facebook" && description) {
    const { fans, about } = splitFacebookDescription(description);
    product = clip(about, 160);
    if (fans) notes.push(`Facebook: ${fans}`);
  } else if (link.kind === "instagram" && description) {
    const followers = /([\d.,]+[KkMm]?)\s*(Followers|pratilaca|pratioca)/i.exec(description);
    if (followers) notes.push(`Instagram: ${followers[1]} pratilaca`);
    const bio = /on Instagram:\s*"([\s\S]+)"\s*$/i.exec(description)?.[1];
    product = clip(bio ?? null, 160);
  } else if (description && !BAD_TITLE.test(description)) {
    product = clip(description, 160);
  }
  if ((!html || wall || !usableTitle) && link.kind !== "website") notes.push("Stranica nije mogla da se pročita automatski: proveri ime i dopuni podatke.");

  return {
    name: name.trim(),
    website: link.kind === "website" ? `${new URL(link.url).origin}` : null,
    instagram: link.kind === "instagram" ? link.handle : contacts.instagram,
    facebook: link.kind === "facebook" ? link.url : link.kind === "adlibrary" && link.pageId ? `https://www.facebook.com/${link.pageId}` : contacts.facebook,
    email: contacts.email,
    phone: contacts.phone,
    product,
    notes: notes.length ? notes.join("\n") : null,
    source: link.kind === "adlibrary" ? "Meta Ad Library" : link.kind === "facebook" ? "Facebook" : link.kind === "instagram" ? "Instagram" : "Sajt",
  };
}

/** Isti prospekt već postoji? Poredi ime, IG nalog, FB link i domen sajta. */
export function findDuplicate<T extends { id: string; name: string; instagram: string | null; facebook?: string | null; website: string | null }>(draft: ProspectDraft, rows: T[]) {
  const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, "").replace(/^@/, "").replace(/\/+$/, "").trim();
  const domain = (s: string | null | undefined) => norm(s).split("/")[0] ?? "";
  return rows.find((r) =>
    norm(r.name) === norm(draft.name) ||
    (!!draft.instagram && norm(r.instagram).replace(/^instagram\.com\//, "") === norm(draft.instagram)) ||
    (!!draft.facebook && !!r.facebook && norm(r.facebook) === norm(draft.facebook)) ||
    (!!draft.website && !!r.website && domain(r.website) === domain(draft.website)),
  );
}

/** Adresa javnog Facebook „page plugin“ prikaza: radi bez prijave i sadrži ime stranice i broj pratilaca. */
export const pagePluginUrl = (pageUrl: string) => `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(pageUrl)}&tabs=&width=340&height=130&small_header=true&hide_cover=true&show_facepile=false`;

const PLUGIN_NOISE = /^(facebook|follow page|like page|share|learn more|send message|pratite stranicu|sviđa mi se|podeli|deli|log in|prijavi se)$/i;

/** Iz HTML-a page plugina vadi ime stranice i broj pratilaca (najbolje što može, Facebook menja izgled). */
export function parsePagePlugin(html: string) {
  const text = (s: string) => decodeHtml(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  let name: string | null = null;
  for (const m of html.matchAll(/<a\b[^>]*href="https?:\/\/(?:www\.)?facebook\.com\/[^"]+"[^>]*>([\s\S]{1,300}?)<\/a>/gi)) {
    const t = text(m[1] ?? "");
    if (t.length >= 2 && t.length <= 80 && !PLUGIN_NOISE.test(t) && !isLoginText(t) && !/\d+\s*(followers|likes|pratilaca)/i.test(t)) { name = t; break; }
  }
  if (!name) {
    const t = /\btitle="([^"]{2,80})"/i.exec(html)?.[1];
    if (t && !PLUGIN_NOISE.test(decodeHtml(t)) && !isLoginText(decodeHtml(t))) name = decodeHtml(t);
  }
  const plain = text(html);
  const fans = /(\d[\d.,\s]*[KkMm]?)\s*(followers|likes|pratilaca|pratioca|sviđanja)/i.exec(plain);
  return { name, fans: fans ? `${fans[1]!.trim()} ${fans[2]}` : null };
}
