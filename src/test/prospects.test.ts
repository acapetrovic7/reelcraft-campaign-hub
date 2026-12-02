import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { fillMessage, followupMessage, followupUpdate, instagramDmUrl, instagramHandle, parseCsv, prospectsFromCsv, unfilledParts, websiteUrl } from "@/lib/content";

describe("prospekti", () => {
  it("CSV parser: navodnici, zarez u polju, BOM, tačka-zarez", () => {
    expect(parseCsv('﻿Firma,Opis\n"A, d.o.o.","rekao je ""da"""\n')).toEqual([["Firma", "Opis"], ["A, d.o.o.", 'rekao je "da"']]);
    expect(parseCsv("Firma;Sajt\r\nX;x.rs\r\n")).toEqual([["Firma", "Sajt"], ["X", "x.rs"]]);
  });
  it("uvoz prepoznaje kolone i čisti prazne vrednosti", () => {
    const rows = prospectsFromCsv("Firma,Sajt,Segment,Prioritet (1=najbolji),Šta reklamiraju,Ugao za prvu poruku\nMed i Bilje,medibilje.rs,A — brend,1,med,Priča\nX,—,B — webshop,2,gedžeti,Hookovi\nY,instagram,A,,,\n");
    expect(rows[0]).toMatchObject({ name: "Med i Bilje", website: "medibilje.rs", segment: "A", priority: 1, product: "med", angle: "Priča" });
    expect(rows[1]).toMatchObject({ website: null, segment: "B", priority: 2 });
    expect(rows[2]).toMatchObject({ website: null, instagram: null, priority: null });
  });
  it("uvozi pravu listu iz prospekti/ ako postoji", () => {
    const f = "prospekti/prospekti-srbija-2026-12.csv";
    if (!existsSync(f)) return;
    const rows = prospectsFromCsv(readFileSync(f, "utf8"));
    expect(rows.length).toBe(64);
    expect(rows.filter((r) => r.priority === 1).length).toBe(17);
    expect(rows.every((r) => r.segment === "A" || r.segment === "B")).toBe(true);
  });
  it("poruke popunjavaju proizvod i pokazuju šta treba ručno dopuniti", () => {
    const msg = fillMessage("Oglas za {proizvod} — [pohvala]. Pozdrav {firma}", { name: "Primed", product: "med sa orahom" });
    expect(msg).toBe("Oglas za med sa orahom — [pohvala]. Pozdrav Primed");
    expect(unfilledParts(msg)).toEqual(["[pohvala]"]);
    expect(followupMessage(1, { name: "X", product: null })).toContain("vaš proizvod");
    expect(followupMessage(9, { name: "X", product: "p" })).toContain("Srećno sa prodajom");
  });
  it("prva poruka prebacuje prospekt u Kontaktiran", () => {
    expect(followupUpdate({ stage: "prospect", followup_count: 0 }, "2026-12-03")).toMatchObject({ stage: "contacted", followup_count: 1, next_contact_date: "2026-12-06" });
  });
  it("Instagram i sajt linkovi", () => {
    expect(instagramHandle("https://www.instagram.com/medibilje/")).toBe("medibilje");
    expect(instagramHandle("@primed.rs")).toBe("primed.rs");
    expect(instagramDmUrl("@primed.rs", "Primed")).toBe("https://ig.me/m/primed.rs");
    expect(instagramDmUrl(null, "Med i Bilje")).toContain("q=Med%20i%20Bilje");
    expect(websiteUrl("medibilje.rs")).toBe("https://medibilje.rs");
  });
});
