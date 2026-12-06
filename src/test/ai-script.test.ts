import { scriptPrompt } from "@/lib/ai-script";

describe("AI prompt za skriptu", () => {
  const client = { name: "Smile", product: "implanti", angle: "strah od zubara", segment: "35–60", business_type: "leadgen", primary_kpi: "CPL", kpi_target: 8, collaboration_goal: null };
  it("sadrži klijenta, format i pobednike, a preskače prazna polja", () => {
    const p = scriptPrompt({ clientId: "c1", kind: "ugc", offer: "besplatan pregled", notes: "" }, client, [{ title: "VSL 1", hook: "Stari hook", script: null, reason: "CPL 5 €" }]);
    expect(p).toContain("Ime: Smile");
    expect(p).toContain("cilj je lead");
    expect(p).toContain("Glavni KPI: CPL (cilj 8)");
    expect(p).toContain("UGC video");
    expect(p).toContain("Problem / ugao: strah od zubara");
    expect(p).toContain("- VSL 1 (CPL 5 €)\n  Hook: Stari hook");
    expect(p).not.toContain("Dodatne napomene");
    expect(p).not.toContain("Cilj saradnje");
  });
});
