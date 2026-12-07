import { cleanTitle, findContacts, findDuplicate, nameFromHandle, parseLink, parseProspectPage } from "@/lib/prospect-link";
import { filterProspects } from "@/lib/prospect-filters";

describe("link prospekta", () => {
  it("prepoznaje vrste linkova", () => {
    expect(parseLink("https://www.facebook.com/lumen.kozmetika/?ref=ads")).toMatchObject({ kind: "facebook", handle: "lumen.kozmetika", url: "https://www.facebook.com/lumen.kozmetika" });
    expect(parseLink("m.facebook.com/profile.php?id=100083456789012")).toMatchObject({ kind: "facebook", pageId: "100083456789012" });
    expect(parseLink("https://www.facebook.com/p/Brzi-Fit-100063123456789/")).toMatchObject({ handle: "Brzi-Fit", pageId: "100063123456789" });
    expect(parseLink("https://www.facebook.com/ads/library/?active_status=active&view_all_page_id=123456789")).toMatchObject({ kind: "adlibrary", pageId: "123456789" });
    expect(parseLink("instagram.com/lumen.kozmetika?igsh=abc")).toMatchObject({ kind: "instagram", handle: "lumen.kozmetika" });
    expect(parseLink("@lumen.kozmetika")).toMatchObject({ kind: "instagram", handle: "lumen.kozmetika" });
    expect(parseLink("lumen.rs/proizvodi")).toMatchObject({ kind: "website" });
    expect(parseLink("nije link")).toBeNull();
  });

  it("pravi ime iz naloga", () => {
    expect(nameFromHandle("lumen.kozmetika")).toBe("Lumen Kozmetika");
    expect(nameFromHandle("BrziFit")).toBe("Brzi Fit");
    expect(nameFromHandle("dental-studio-smile-bg")).toBe("Dental Studio Smile BG");
  });

  it("čisti naslove", () => {
    expect(cleanTitle("Lumen Kozmetika | Facebook")).toBe("Lumen Kozmetika");
    expect(cleanTitle("Lumen Kozmetika (@lumen.kozmetika) • Instagram photos and videos")).toBe("Lumen Kozmetika");
    expect(cleanTitle("Brzi Fit - Početna")).toBe("Brzi Fit");
  });

  it("čita Facebook stranicu", () => {
    const html = `<html><head><meta property="og:title" content="Lumen Kozmetika" /><meta property="og:description" content="Lumen Kozmetika, Beograd. 12.345 likes &#183; 40 talking about this. Prirodna kozmetika za suvu ko&#x17e;u." /></head></html>`;
    const d = parseProspectPage(parseLink("facebook.com/lumen.kozmetika")!, html);
    expect(d.name).toBe("Lumen Kozmetika");
    expect(d.facebook).toBe("https://www.facebook.com/lumen.kozmetika");
    expect(d.product).toBe("Prirodna kozmetika za suvu kožu.");
    expect(d.notes).toBe("Facebook: 12.345 likes");
    expect(d.source).toBe("Facebook");
  });

  it("kad Facebook traži prijavu, ime uzima iz linka", () => {
    const login = `<title>Log into Facebook</title><meta property="og:title" content="Log into Facebook" />`;
    const d = parseProspectPage(parseLink("https://www.facebook.com/BrziFit")!, login);
    expect(d.name).toBe("Brzi Fit");
    expect(parseProspectPage(parseLink("https://www.facebook.com/BrziFit")!, null).notes).toContain("nije mogla da se pročita");
  });

  it("sa sajta vadi ime, opis i kontakte", () => {
    const html = `<meta property="og:site_name" content="Lumen"><meta name="description" content="Prirodna kozmetika iz Srbije"><title>Početna | Lumen</title>
      <a href="https://www.instagram.com/lumen.rs/">IG</a><a href="https://www.facebook.com/sharer/sharer.php">x</a><a href="https://facebook.com/lumenrs">FB</a>
      <a href="mailto:info@lumen.rs">pišite</a><a href="tel:+381 64 123 4567">poziv</a>`;
    const d = parseProspectPage(parseLink("https://lumen.rs/shop?x=1")!, html);
    expect(d).toMatchObject({ name: "Lumen", website: "https://lumen.rs", instagram: "lumen.rs", facebook: "https://www.facebook.com/lumenrs", email: "info@lumen.rs", phone: "+381 64 123 4567", product: "Prirodna kozmetika iz Srbije", source: "Sajt" });
  });

  it("ne uzima lažne mejlove iz slika", () => {
    expect(findContacts(`<img src="logo@2x.png"> kontakt: prodaja@firma.rs`).email).toBe("prodaja@firma.rs");
  });

  it("nalazi duplikat po imenu, IG nalogu ili domenu", () => {
    const rows = [{ id: "1", name: "Lumen Kozmetika", instagram: "@lumen.kozmetika", facebook: null, website: "https://www.lumen.rs/" }];
    const base = { name: "X", website: null, instagram: null, facebook: null, email: null, phone: null, product: null, notes: null, source: "Sajt" };
    expect(findDuplicate({ ...base, name: "lumen kozmetika" }, rows)?.id).toBe("1");
    expect(findDuplicate({ ...base, instagram: "lumen.kozmetika" }, rows)?.id).toBe("1");
    expect(findDuplicate({ ...base, website: "https://lumen.rs" }, rows)?.id).toBe("1");
    expect(findDuplicate({ ...base, website: "https://drugo.rs" }, rows)).toBeUndefined();
  });
});

describe("filteri prospekata", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const p = (id: string, created: string, extra = {}) => ({ id, name: id, created_at: created, priority: 2, segment: "A", product: null, angle: null, notes: null, instagram: null, email: null, website: null, facebook: null, ads_active: null, source: null, ...extra });
  const rows = [p("Alfa", "2026-11-01T10:00:00Z", { priority: 1, ads_active: 3 }), p("Beta", "2026-12-07T08:00:00Z", { instagram: "beta" }), p("Gama", "2026-12-03T08:00:00Z", { ads_active: 20, email: "g@g.rs" })];
  const f = { q: "", segment: "", priority: "", added: "", contact: "", sort: "newest" as const };
  it("sortira", () => {
    expect(filterProspects(rows, f, now).map((r) => r.id)).toEqual(["Beta", "Gama", "Alfa"]);
    expect(filterProspects(rows, { ...f, sort: "ads" }, now).map((r) => r.id)).toEqual(["Gama", "Alfa", "Beta"]);
    expect(filterProspects(rows, { ...f, sort: "priority" }, now).map((r) => r.id)).toEqual(["Alfa", "Beta", "Gama"]);
  });
  it("filtrira po datumu i kontaktu", () => {
    expect(filterProspects(rows, { ...f, added: "1" }, now).map((r) => r.id)).toEqual(["Beta"]);
    expect(filterProspects(rows, { ...f, added: "7" }, now).map((r) => r.id)).toEqual(["Beta", "Gama"]);
    expect(filterProspects(rows, { ...f, contact: "instagram" }, now).map((r) => r.id)).toEqual(["Beta"]);
    expect(filterProspects(rows, { ...f, contact: "none" }, now).map((r) => r.id)).toEqual(["Alfa"]);
  });
});

describe("Facebook page plugin", () => {
  it("vadi ime i pratioce", async () => {
    const { parsePagePlugin } = await import("@/lib/prospect-link");
    const html = `<div><a href="https://www.facebook.com/zlatnapcela.rs" target="_blank"><span>Zlatna P&#x10d;ela</span></a><div>8,412 followers</div><a href="https://www.facebook.com/zlatnapcela.rs">Follow Page</a></div>`;
    expect(parsePagePlugin(html)).toEqual({ name: "Zlatna Pčela", fans: "8,412 followers" });
    expect(parsePagePlugin("<div>nista</div>")).toEqual({ name: null, fans: null });
  });
});

describe("Facebook stranica za prijavu", () => {
  it("ne uzima tekst prijave kao ime firme", async () => {
    const { parseProspectPage, parseLink, parsePagePlugin } = await import("@/lib/prospect-link");
    const sr = `<title>Facebook – prijavite se ili se registrujte</title><meta name="description" content="Prijavite se na Facebook da biste delili sadržaj..."><form id="login_form" action="/login/device-based/regular/login/">`;
    const d = parseProspectPage(parseLink("https://www.facebook.com/BrziFit")!, sr);
    expect(d.name).toBe("Brzi Fit");
    expect(d.product).toBeNull();
    for (const t of ["Prijavite se na Facebook", "Log into Facebook", "Facebook – log in or sign up", "Пријавите се на Facebook", "Morate se prijaviti da biste nastavili"]) {
      expect(parseProspectPage(parseLink("facebook.com/zlatnapcela.rs")!, `<title>${t}</title>`).name).toBe("Zlatnapcela RS");
    }
    expect(parsePagePlugin(`<a href="https://www.facebook.com/login/">Prijavite se</a>`).name).toBeNull();
  });
  it("profil bez imena u linku dobija privremeno ime", async () => {
    const { parseProspectPage, parseLink } = await import("@/lib/prospect-link");
    expect(parseProspectPage(parseLink("facebook.com/profile.php?id=100083456789012")!, null).name).toBe("Facebook stranica 100083456789012");
  });
});
