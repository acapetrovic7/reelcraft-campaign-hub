import { describe, expect, it } from "vitest";
import { addDays, followupUpdate, fullScript, leadsToContact, nextFollowupDays, scriptSeconds, wordCount } from "@/lib/content";

describe("follow-up leadova", () => {
  it("razmak raste 3 → 4 → 7 dana", () => {
    expect([1, 2, 3, 6].map(nextFollowupDays)).toEqual([3, 4, 7, 7]);
  });
  it("javljanje broji, zakazuje sledeći kontakt i pomera novi lead u Kontaktiran", () => {
    expect(followupUpdate({ stage: "lead", followup_count: 0 }, "2026-12-02")).toEqual({ followup_count: 1, last_contact_date: "2026-12-02", next_contact_date: "2026-12-05", stage: "contacted" });
    expect(followupUpdate({ stage: "proposal", followup_count: 2 }, "2026-12-30")).toEqual({ followup_count: 3, last_contact_date: "2026-12-30", next_contact_date: "2027-01-06" });
  });
  it("lista za danas: samo otvoreni leadovi sa današnjim ili zakasnelim kontaktom", () => {
    const l = (id: string, stage: string, next_contact_date: string | null, archived = false) => ({ id, stage, next_contact_date, archived });
    const out = leadsToContact([l("a", "lead", "2026-12-02"), l("b", "call", "2026-11-28"), l("c", "lead", "2026-12-03"), l("d", "active", "2026-12-01"), l("e", "lost", "2026-12-01"), l("f", "lead", "2026-12-01", true), l("g", "lead", null)], "2026-12-02");
    expect(out.map((x) => x.id)).toEqual(["b", "a"]);
  });
  it("addDays prelazi mesec i godinu", () => {
    expect(addDays("2026-12-30", 7)).toBe("2027-01-06");
  });
});

describe("skripte", () => {
  it("broji reči i procenjuje trajanje (~2,5 reči/s)", () => {
    expect(wordCount("Da li te  muči", null, "akne?")).toBe(5);
    expect(scriptSeconds("jedan dva tri četiri pet")).toBe(2);
  });
  it("cela skripta spaja hook, telo i CTA bez praznih delova", () => {
    expect(fullScript({ hook: "Hook", script: " ", cta: "Klikni" })).toBe("Hook\n\nKlikni");
  });
});
