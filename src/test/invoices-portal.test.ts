import { invoiceItems, invoiceTotals } from "@/lib/invoice-pdf";
import { lastMonths, monthlyReport } from "@/lib/report";
import { buildBrief, fillHook, hookTemplatesFor } from "@/lib/briefs";

describe("fakture", () => {
  it("sabira stavke i PDV", () => {
    const t = invoiceTotals([{ description: "Retainer", quantity: 1, unit_price: 744 }, { description: "VSL", quantity: 2, unit_price: 60.5 }], 20);
    expect(t).toEqual({ subtotal: 865, vat: 173, total: 1038 });
  });
  it("stara faktura bez stavki dobija jednu stavku bez PDV-a u ceni", () => {
    expect(invoiceItems({ items: [], description: "Retainer", amount: 120, vat_rate: 20 })).toEqual([{ description: "Retainer", quantity: 1, unit_price: 100 }]);
  });
  it("preskače prazne stavke", () => {
    expect(invoiceItems({ items: [{ description: " ", quantity: 1, unit_price: 5 }, { description: "A", quantity: "2", unit_price: "3" }], description: "x", amount: 6, vat_rate: 0 })).toEqual([{ description: "A", quantity: 2, unit_price: 3 }]);
  });
});

describe("mesečni izveštaj", () => {
  const client = { id: "c1", pkg_video: 3, pkg_static: 2, business_type: "ecommerce" };
  const creative = (id: string, completed: string | null, extra = {}) => ({ id, title: id, kind: "vsl", hook: null, hook_type: null, link: null, completed_date: completed, is_template: false, result_status: "insufficient", winner_reason: null, test_roas: null, test_cpa: null, test_spend: null, client_id: "c1", ...extra });
  const data = {
    client,
    creatives: [creative("a", "2026-11-03"), creative("b", "2026-11-28", { kind: "static", result_status: "winner" }), creative("c", "2026-12-01"), creative("d", "2026-11-10", { client_id: "c2" })],
    campaigns: [{ id: "k1", name: "Prodaja", objective: "sales", client_id: "c1" }, { id: "k2", name: "Tuđa", objective: "sales", client_id: "c2" }],
    reports: [
      { campaign_id: "k1", period_from: "2026-11-01", period_to: "2026-11-15", spend: 500, revenue: 2000, purchases: 20, leads: 0, qualified_leads: 0, booked_calls: 0 },
      { campaign_id: "k1", period_from: "2026-11-16", period_to: "2026-11-30", spend: 500, revenue: 1000, purchases: 10, leads: 0, qualified_leads: 0, booked_calls: 0 },
      { campaign_id: "k1", period_from: "2026-11-25", period_to: "2026-12-05", spend: 999, revenue: 0, purchases: 0, leads: 0, qualified_leads: 0, booked_calls: 0 },
      { campaign_id: "k2", period_from: "2026-11-01", period_to: "2026-11-30", spend: 777, revenue: 0, purchases: 0, leads: 0, qualified_leads: 0, booked_calls: 0 },
    ],
    months: [{ month: "2026-11-01", report_summary: "Dobro", report_next_steps: "Skaliranje", report_published: true }],
  };
  it("uzima samo periode ceo unutar meseca i samo kampanje klijenta", () => {
    const r = monthlyReport("2026-11", data);
    expect(r.spend).toBe(1000);
    expect(r.revenue).toBe(3000);
    expect(r.roas).toBe(3);
    expect(r.cpa).toBeCloseTo(33.33, 1);
  });
  it("broji isporučene kreative i pobednike u mesecu", () => {
    const r = monthlyReport("2026-11", data);
    expect(r.delivered.map((c) => c.id)).toEqual(["a", "b"]);
    expect([r.deliveredVideo, r.deliveredStatic]).toEqual([1, 1]);
    expect(r.winners.map((c) => c.id)).toEqual(["b"]);
    expect(r.summary).toBe("Dobro");
    expect(r.published).toBe(true);
  });
  it("lista poslednjih meseci", () => {
    expect(lastMonths("2026-01-15", 3)).toEqual(["2026-01", "2025-12", "2025-11"]);
  });
});

describe("hookovi i brief", () => {
  it("popunjava oznake, a nedostajuće ostavlja u zagradama", () => {
    expect(fillHook("Ako ti {problem}, probaj {proizvod}.", { product: "Lumen serum" })).toBe("Ako ti [problem kupca], probaj Lumen serum.");
  });
  it("filtrira šablone po vrsti biznisa", () => {
    expect(hookTemplatesFor("ecommerce").every((h) => h.fit !== "leadgen")).toBe(true);
    expect(hookTemplatesFor("leadgen", "offer").every((h) => h.type === "offer" && h.fit !== "ecommerce")).toBe(true);
  });
  it("pravi brief i CTA za lead gen", () => {
    const b = buildBrief({ client: { name: "Smile", product: "implanti", angle: null, segment: null, business_type: "leadgen", primary_kpi: "CPL", kpi_target: 8, collaboration_goal: null }, kind: "vsl", hookType: "offer", hook: "Besplatan pregled", offer: "pregled gratis", audience: "", problem: "", result: "", references: [{ title: "VSL 1", hook: "Stari hook", reason: "CPL 5 €" }] });
    expect(b.brief).toContain("KPI: CPL ≤ 8");
    expect(b.brief).toContain("• VSL 1: „Stari hook“ (CPL 5 €)");
    expect(b.cta).toContain("ostavi kontakt");
    expect(b.script).toContain("[0–3 s] HOOK: Besplatan pregled");
  });
});
