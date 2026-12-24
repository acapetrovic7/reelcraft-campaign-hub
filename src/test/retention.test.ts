import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { clientHealth, kpiStatus, profitability, winnerCandidate } from "@/lib/health";
import { invoicedByClient, retentionMetrics } from "@/lib/retention";
import { BASE_FEE, VSL_PRICE, STANDARD_PACKAGE_FEES, clientPackage, monthlyVsl } from "@/lib/agency";

const client = (over: Record<string, unknown> = {}) => ({
  id: "c", name: "Brend", stage: "active", archived: false, monthly_fee: 546,
  contract_start: "2026-09-01", contract_end: null, notice_days: 30, churned_at: null, churn_reason: null, ...over,
});

describe("retencija i profitabilnost", () => {
  it("vođenje Meta oglasa košta 279 EUR mesečno", () => {
    expect(BASE_FEE).toBe(279);
    expect(STANDARD_PACKAGE_FEES.base).toBe(279);
  });
  it("VSL ostaje 99 EUR, paket sa 4 VSL je 675 EUR", () => {
    expect(VSL_PRICE).toBe(99);
    expect(STANDARD_PACKAGE_FEES.vsl3).toBe(675);
  });
  it("paket sa 7 VSL je 972 EUR", () => {
    expect(STANDARD_PACKAGE_FEES.vsl5).toBe(972);
  });
  it("Custom zadržava posebno ugovoren broj VSL", () => {
    expect(clientPackage({ package: "custom", pkg_video: 9 })).toEqual({ label: "Custom", vsl: 9 });
  });
  it("KPI smer: CPA je bolji kad je manji, ROAS kad je veći", () => {
    expect(kpiStatus("CPA", 18, 20)).toBe("ok");
    expect(kpiStatus("CPA", 23, 20)).toBe("below");
    expect(kpiStatus("CPA", 40, 20)).toBe("bad");
    expect(kpiStatus("ROAS", 3.2, 3)).toBe("ok");
    expect(kpiStatus("ROAS", 2, 3)).toBe("bad");
    expect(kpiStatus("ROAS", null, 3)).toBeNull();
  });
  it("health uključuje KPI, kašnjenje isporuke i istek ugovora", () => {
    const base = { client: { id: "c", next_step: "Poziv", next_contact_date: "2026-12-20" }, tasks: [], invoices: [], creatives: [], today: "2026-12-10" };
    expect(clientHealth({ ...base, kpi: { name: "ROAS", actual: 1, target: 3 } }).status).toBe("red");
    expect(clientHealth({ ...base, kpi: { name: "ROAS", actual: 2.7, target: 3 } }).status).toBe("yellow");
    expect(clientHealth({ ...base, deliveryLag: [{ key: "video", label: "Video", done: 1, target: 5 }] }).status).toBe("yellow");
    expect(clientHealth({ ...base, client: { ...base.client, contract_end: "2026-12-30", notice_days: 30 } }).reasons[0]).toContain("Ugovor ističe");
    expect(clientHealth({ ...base, creatives: [{ client_id: "c", production_status: "review", approval_status: "sent", approval_sent_at: "2026-12-05" }] }).reasons[0]).toContain("> 2 dana");
  });
  it("profitabilnost računa sate po internoj ceni i koristi fakturisani iznos", () => {
    const p = profitability(546, { actual_hours: 10, external_cost: 100 }, { hourlyCost: 15, invoiced: 600 });
    expect(p.revenue).toBe(600);
    expect(p.cost).toBe(250);
    expect(p.margin).toBe(350);
    expect(p.perHour).toBe(35);
  });
  it("fakturisano po klijentu ignoriše otkazane i nacrte", () => {
    const m = invoicedByClient([
      { client_id: "c", amount: 546, status: "unpaid", retainer_month: "2026-12-01", created_at: "2026-12-01T00:00:00Z" },
      { client_id: "c", amount: 99, status: "cancelled", retainer_month: null, created_at: "2026-12-03T00:00:00Z" },
      { client_id: "c", amount: 50, status: "draft", retainer_month: null, created_at: "2026-12-03T00:00:00Z" },
    ], "2026-12");
    expect(m.get("c")).toBe(546);
  });
  it("churn, trajanje i kontrolne tačke", () => {
    const r = retentionMetrics([
      client(),
      client({ id: "d", contract_start: "2026-11-05" }),
      client({ id: "x", stage: "lost", contract_start: "2026-06-01", churned_at: "2026-11-01", churn_reason: "budget", monthly_fee: 249 }),
    ] as never, "2026-12-02");
    expect(r.mrr).toBe(1092);
    expect(r.churned90).toBe(1);
    expect(r.churnedMrr90).toBe(249);
    expect(r.churnRate90).toBeCloseTo(1 / 3);
    expect(r.reasons).toEqual([["budget", 1]]);
    expect(r.checkpoints.map((c) => `${c.client.id}:${c.day}`)).toEqual(["c:90", "d:30"]);
  });
  it("kandidat za Winner: CPA ≥20% bolji od cilja uz dovoljno potrošnje", () => {
    const kpi = { primary_kpi: "CPA", kpi_target: 20 };
    expect(winnerCandidate({ result_status: "insufficient", test_spend: 60, test_cpa: 15, test_roas: null }, kpi)).toBe(true);
    expect(winnerCandidate({ result_status: "insufficient", test_spend: 10, test_cpa: 15, test_roas: null }, kpi)).toBe(false);
    expect(winnerCandidate({ result_status: "insufficient", test_spend: 60, test_cpa: 19, test_roas: null }, kpi)).toBe(false);
  });
  it("paket i VSL kvota dolaze iz istog izvora", () => {
    expect(clientPackage({ package: "vsl3", pkg_video: 4 })).toEqual({ label: "Vođenje + 4 VSL", vsl: 4 });
    expect(clientPackage({ package: "vsl5", pkg_video: 7 })).toEqual({ label: "Vođenje + 7 VSL", vsl: 7 });
    expect(monthlyVsl([
      { client_id: "c", kind: "vsl", production_status: "ready", completed_date: "2026-12-04" },
      { client_id: "c", kind: "vsl", production_status: "ready", completed_date: "2026-11-30" },
      { client_id: "c", kind: "static", production_status: "ready", completed_date: "2026-12-04" },
    ], "c", "2026-12").ready).toBe(1);
  });
  it("migracija: datum naplate se popunjava pre validacije i cron funkcije nisu dostupne korisnicima", () => {
    const sql = readFileSync("drizzle/migrations/0004_retention_automation.sql", "utf8");
    expect(sql).toContain("CREATE TRIGGER a_invoice_paid_date BEFORE INSERT OR UPDATE ON public.invoices");
    expect("a_invoice_paid_date" < "agency_validate").toBe(true);
    expect("a_creative_approval" < "creatives_completed_date").toBe(true);
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.bill_monthly_retainers_for(uuid) FROM PUBLIC, anon, authenticated;");
  });
});
