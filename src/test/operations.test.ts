import { describe, expect, it } from "vitest";
import { belgradeToday, campaignMetrics, type Row } from "@/lib/crm";
import { contractedRetainers, reportTotals, reportsInPeriod, taskMatches, winningCreatives } from "@/lib/operations";
import { calendarItems, monthlyRevenue } from "@/lib/agency";
import { readFileSync } from "node:fs";
import { clientHealth } from "@/lib/health";

describe("agency operational rules", () => {
  it("client status follows Hitno / Traži pažnju / Dopuni podatke / U redu rules", () => {
    const today = "2026-12-10";
    const client = { id: "c", next_step: "Poziv", next_contact_date: "2026-12-12" };
    const base = { client, tasks: [], invoices: [], creatives: [], today };
    expect(clientHealth(base).status).toBe("green");
    expect(clientHealth({ ...base, tasks: [{ client_id: "c", status: "open", due_date: "2026-12-01", priority: "high" }] }).status).toBe("red");
    expect(clientHealth({ ...base, invoices: [{ client_id: "c", status: "unpaid", due_date: "2026-12-01" }] }).status).toBe("red");
    expect(clientHealth({ ...base, tasks: [{ client_id: "c", status: "open", due_date: "2026-12-01", priority: "medium" }] }).status).toBe("yellow");
    expect(clientHealth({ ...base, creatives: [{ client_id: "c", production_status: "review" }] }).status).toBe("yellow");
    expect(clientHealth({ ...base, client: { ...client, next_contact_date: "2026-12-01" } }).status).toBe("yellow");
    expect(clientHealth({ ...base, client: { ...client, next_step: null } }).status).toBe("missing");
  });
  it("the winners library includes only manually marked Winner creatives", () => {
    const winner = { id: "winner", result_status: "winner", hook: "Ugao", winner_reason: "Najbolji rezultat" };
    expect(winningCreatives([winner, { ...winner, id: "meets", result_status: "meets" }, { ...winner, id: "testing", result_status: "insufficient" }])).toEqual([winner]);
  });
  it("uses Belgrade day across UTC midnight", () => {
    expect(belgradeToday(new Date("2026-11-07T23:30:00Z"))).toBe("2026-11-08");
  });
  it("only unfinished tasks with a past deadline are overdue", () => {
    expect(taskMatches({ status: "in_progress", due_date: "2026-11-06" }, "overdue", "2026-11-07")).toBe(true);
    expect(taskMatches({ status: "done", due_date: "2026-11-06" }, "overdue", "2026-11-07")).toBe(false);
    expect(taskMatches({ status: "open", due_date: "2026-11-07" }, "overdue", "2026-11-07")).toBe(false);
  });
  it("separates today's and waiting-client tasks", () => {
    expect(taskMatches({ status: "open", due_date: "2026-11-07" }, "today", "2026-11-07")).toBe(true);
    expect(taskMatches({ status: "waiting_client", due_date: null }, "waiting_client")).toBe(true);
    expect(taskMatches({ status: "open", due_date: null }, "waiting_client")).toBe(false);
  });
  it("only active unarchived clients contribute contracted retainers", () => {
    expect(contractedRetainers([{ stage: "active", archived: false, monthly_fee: 500 }, { stage: "paused", archived: false, monthly_fee: 900 }, { stage: "active", archived: true, monthly_fee: 1000 }])).toBe(500);
  });
  it("aggregates ratios from summed results, not averages", () => {
    const base = { purchases: 0, leads: 0, qualified_leads: 0, booked_calls: 0, sales: 0 };
    expect(campaignMetrics(reportTotals([{ ...base, spend: 100, revenue: 500 }, { ...base, spend: 900, revenue: 900 }])).roas).toBe(1.4);
  });
  it("includes only whole periods without prorating", () => {
    const rows = [{ period_from: "2026-11-01", period_to: "2026-11-07" }, { period_from: "2026-10-25", period_to: "2026-11-02" }] as Row<"campaign_reports">[];
    expect(reportsInPeriod(rows, "2026-11-01", "2026-11-07")).toEqual([rows[0]]);
  });
  it("derives follow-ups from leads without extra calendar events", () => {
    const items = calendarItems([], [], [], [{ id: "lead-1", name: "Brend", stage: "proposal", archived: false, next_step: "Poziv", next_contact_date: "2026-11-07" }]);
    expect(items).toMatchObject([{ id: "lead-1", date: "2026-11-07", source: "lead", client_id: "lead-1" }]);
  });
  it("excludes ready creatives from deadlines", () => {
    expect(calendarItems([], [], [{ id: "c", title: "Reel", due_date: "2026-11-07", production_status: "ready", client_id: null }])).toEqual([]);
  });
  it("revenue counts paid invoices by payment date, never drafts", () => {
    expect(monthlyRevenue([{ status: "paid", amount: 300, paid_date: "2026-11-01", created_at: "2026-10-01" }, { status: "draft", amount: 900, paid_date: null, created_at: "2026-11-01" }], new Date("2026-11-07"), 1)[0]?.amount).toBe(300);
  });
  it("billing migration enforces active positive retainers and concurrent deduplication", () => {
    const sql = readFileSync("drizzle/migrations/0002_agency_operations.sql", "utf8");
    expect(sql).toContain("c.stage = 'active' AND NOT c.archived AND c.monthly_fee > 0");
    expect(sql).toContain("ON CONFLICT (user_id,client_id,retainer_month) WHERE retainer_month IS NOT NULL DO NOTHING");
  });
  it("database rejects overlapping reporting periods and requires a Winner reason", () => {
    const sql = readFileSync("drizzle/migrations/0002_agency_operations.sql", "utf8");
    expect(sql).toContain("r.period_from <= NEW.period_to AND r.period_to >= NEW.period_from");
    expect(sql).toContain("NEW.result_status = 'winner' AND nullif(trim(NEW.winner_reason),'') IS NULL");
  });
});