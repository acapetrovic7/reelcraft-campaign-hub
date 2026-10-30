import { describe, expect, it } from "vitest";
import { campaignMetrics, isOverdue } from "@/lib/crm";

describe("campaign metrics", () => {
  it("ROAS = revenue / spend", () => {
    expect(campaignMetrics({ spend: 100, revenue: 350, leads: 0, purchases: 0 }).roas).toBe(3.5);
  });
  it("CPL = spend / leads", () => {
    expect(campaignMetrics({ spend: 200, revenue: 0, leads: 40, purchases: 0 }).cpl).toBe(5);
  });
  it("CPA = spend / purchases, null without purchases", () => {
    expect(campaignMetrics({ spend: 300, revenue: 0, leads: 0, purchases: 10 }).cpa).toBe(30);
    expect(campaignMetrics({ spend: 300, revenue: 0, leads: 0, purchases: 0 }).cpa).toBeNull();
  });
  it("overdue only before today", () => {
    const today = new Date("2026-10-30T10:00:00");
    expect(isOverdue("2026-10-29", today)).toBe(true);
    expect(isOverdue("2026-10-31", today)).toBe(false);
  });
});
