import { createFileRoute } from "@tanstack/react-router";
import { belgradeToday } from "@/lib/crm";

/**
 * Javni portal klijenta. Pristup ima svako ko zna link (nasumični UUID u clients.portal_token),
 * i to samo dok je portal uključen. Vraća isključivo podatke tog jednog klijenta.
 *
 * GET  /api/portal/:token  → kreative, fakture, izveštaji
 * POST /api/portal/:token  → { creative_id, decision: "approved" | "changes", comment }
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CREATIVE_COLS = "id,title,kind,hook,hook_type,link,script,cta,brief,approval_status,approval_comment,approval_sent_at,approved_at,production_status,revision_count,due_date,completed_date,is_template,result_status,winner_reason,test_roas,test_cpa,test_spend,client_id";
const INVOICE_COLS = "id,invoice_number,description,amount,currency,status,issue_date,service_date,due_date,paid_date,created_at,vat_rate,note,items";
const ISSUER_COLS = "company_name,company_address,company_city,company_pib,company_mb,company_bank,company_account,company_email,company_phone,company_website,invoice_place,invoice_signatory,invoice_note";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

async function findClient(token: string) {
  if (!UUID.test(token)) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const { data } = await db.from("clients")
    .select("id,user_id,name,contact_name,business_type,pkg_video,pkg_static,billing_name,billing_address,billing_city,billing_pib,billing_mb,email,portal_enabled,archived")
    .eq("portal_token", token).maybeSingle();
  if (!data || !data.portal_enabled || data.archived) return null;
  return { db, client: data };
}

export const Route = createFileRoute("/api/portal/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const found = await findClient(params.token);
        if (!found) return json({ error: "Link nije važeći ili je portal isključen." }, 404);
        const { db, client } = found;
        const since = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
        const [creatives, invoices, campaigns, settings, months] = await Promise.all([
          db.from("creatives").select(CREATIVE_COLS).eq("client_id", client.id).eq("is_template", false).order("due_date", { ascending: true, nullsFirst: false }),
          db.from("invoices").select(INVOICE_COLS).eq("client_id", client.id).in("status", ["unpaid", "paid"]).gte("created_at", since).order("created_at", { ascending: false }),
          db.from("campaigns").select("id,name,objective,client_id").eq("client_id", client.id),
          db.from("agency_settings").select(ISSUER_COLS).eq("user_id", client.user_id).maybeSingle(),
          db.from("client_months").select("month,report_summary,report_next_steps,report_published").eq("client_id", client.id).eq("report_published", true),
        ]);
        const campaignIds = (campaigns.data ?? []).map((c: { id: string }) => c.id);
        const reports = campaignIds.length
          ? await db.from("campaign_reports").select("campaign_id,period_from,period_to,spend,revenue,purchases,leads,qualified_leads,booked_calls").in("campaign_id", campaignIds).gte("period_from", since)
          : { data: [] };
        const { user_id: _owner, portal_enabled: _e, archived: _a, ...publicClient } = client;
        return json({
          today: belgradeToday(),
          client: publicClient,
          issuer: settings.data ?? {},
          creatives: creatives.data ?? [],
          invoices: invoices.data ?? [],
          campaigns: campaigns.data ?? [],
          reports: reports.data ?? [],
          months: months.data ?? [],
        });
      },
      POST: async ({ params, request }) => {
        const found = await findClient(params.token);
        if (!found) return json({ error: "Link nije važeći ili je portal isključen." }, 404);
        const { db, client } = found;
        let body: { creative_id?: unknown; decision?: unknown; comment?: unknown };
        try { body = await request.json(); } catch { return json({ error: "Neispravan zahtev." }, 400); }
        const decision = body.decision === "approved" || body.decision === "changes" ? body.decision : null;
        const creativeId = typeof body.creative_id === "string" && UUID.test(body.creative_id) ? body.creative_id : null;
        const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 2000) : "";
        if (!decision || !creativeId) return json({ error: "Neispravan zahtev." }, 400);
        if (decision === "changes" && !comment) return json({ error: "Napišite šta treba izmeniti." }, 400);

        const { data: creative } = await db.from("creatives").select("id,title,approval_status").eq("id", creativeId).eq("client_id", client.id).maybeSingle();
        if (!creative) return json({ error: "Kreativa nije pronađena." }, 404);
        if (creative.approval_status !== "sent") return json({ error: "Ova kreativa više ne čeka odobrenje." }, 409);

        // Okidač u bazi pomera kreativu: odobreno → „Spremna“, izmene → nazad u montažu i +1 runda.
        const { error } = await db.from("creatives").update({ approval_status: decision, approval_comment: comment || null }).eq("id", creative.id);
        if (error) return json({ error: "Čuvanje nije uspelo. Pokušajte ponovo." }, 500);

        const today = belgradeToday();
        const who = client.contact_name || client.name;
        await db.from("client_activities").insert({
          user_id: client.user_id, client_id: client.id, kind: "note", activity_date: today,
          summary: decision === "approved" ? `Portal: ${who} je odobrio/la kreativu „${creative.title}“.${comment ? ` Komentar: ${comment}` : ""}` : `Portal: ${who} traži izmene na kreativi „${creative.title}“: ${comment}`,
        });
        if (decision === "changes") {
          const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
          await db.from("tasks").insert({ user_id: client.user_id, client_id: client.id, title: `Izmene: ${creative.title} (${comment.slice(0, 80)}${comment.length > 80 ? "…" : ""})`, due_date: due, status: "open", done: false });
        }
        return json({ ok: true });
      },
    },
  },
});
