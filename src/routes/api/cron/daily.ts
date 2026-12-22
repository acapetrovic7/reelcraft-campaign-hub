import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { belgradeToday } from "@/lib/crm";

/**
 * Dnevni cron (pozivati jednom dnevno, npr. 06:00 po Beogradu):
 * - svaki dan: generiše zadatke iz ponavljajućih rutina
 * - od 1. do 3. u mesecu: fakturiše retainere i pravi mesečni plan kreativa
 * - svaki dan: čita Zoho Mail (ko je povezan) i osvežava mejl pipeline, leadove i zadatke
 *   (funkcije su idempotentne, pa ponovljeni poziv ne pravi duplikate)
 *
 * Poziv: POST /api/cron/daily sa zaglavljem "Authorization: Bearer <LOVABLE_CRON_SECRET>".
 */
export const Route = createFileRoute("/api/cron/daily")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const db = supabaseAdmin as any;
        const today = belgradeToday();
        const monthStart = Number(today.slice(8, 10)) <= 3;

        const { data: owners, error } = await db.rpc("agency_owner_ids");
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

        const results: Record<string, unknown>[] = [];
        for (const row of (owners ?? []) as (string | { agency_owner_ids: string })[]) {
          const userId = typeof row === "string" ? row : row.agency_owner_ids;
          const out: Record<string, unknown> = { userId };
          const run = async (fn: string) => {
            const { data, error: e } = await db.rpc(fn, { p_user: userId });
            out[fn] = e ? `greška: ${e.message}` : Number(data);
          };
          await run("generate_recurring_tasks_for");
          if (monthStart) {
            await run("bill_monthly_retainers_for");
            await run("plan_monthly_creatives_for");
          }
          results.push(out);
        }
        // Zoho Mail: osveži mejl pipeline za svakog ko je povezao Zoho (greška jednog ne zaustavlja ostale).
        const { data: zoho } = await db.from("zoho_connections").select("user_id");
        if (zoho?.length) {
          const { syncUser } = await import("@/lib/zoho.server");
          for (const z of zoho as { user_id: string }[]) {
            try {
              results.push({ userId: z.user_id, zoho: await syncUser(db, z.user_id) });
            } catch (e) {
              results.push({ userId: z.user_id, zoho: `greška: ${e instanceof Error ? e.message : String(e)}` });
            }
          }
        }
        return Response.json({ ok: true, today, results });
      },
    },
  },
});
