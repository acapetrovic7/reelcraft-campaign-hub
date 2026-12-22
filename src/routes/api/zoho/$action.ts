import { createFileRoute } from "@tanstack/react-router";

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function auth(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const { data } = await db.auth.getUser(token);
  return data?.user?.id ? { db, userId: data.user.id as string } : null;
}

/**
 * Zoho Mail veza za prijavljenog korisnika:
 * GET  /api/zoho/status      stanje veze
 * POST /api/zoho/connect     { code } iz Zoho Self Client-a -> čuva refresh token
 * POST /api/zoho/sync        odmah pročita mejlove i osveži pipeline
 * POST /api/zoho/disconnect  briše vezu
 *
 * Greška se uvek vraća kao jasan odgovor ({ error }), nikada kao neobrađen 500.
 */
export const Route = createFileRoute("/api/zoho/$action")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        if (params.action !== "status") return fail(404, "Nepoznata akcija.");
        try {
          const a = await auth(request);
          if (!a) return fail(401, "Niste prijavljeni.");
          const { data } = await a.db.from("zoho_connections").select("email,dc,last_sync_at,last_error,created_at").eq("user_id", a.userId).maybeSingle();
          const configured = !!(process.env["ZOHO_CLIENT_ID"] && process.env["ZOHO_CLIENT_SECRET"]);
          return Response.json({ configured, connected: !!data, ...(data ?? {}) });
        } catch (e) {
          return fail(500, `Greška: ${e instanceof Error ? e.message : String(e)}`);
        }
      },
      POST: async ({ params, request }) => {
        try {
          const a = await auth(request);
          if (!a) return fail(401, "Niste prijavljeni.");
          const { ZohoError, ZohoNetworkError, exchangeCode, mailAccount, syncUser } = await import("@/lib/zoho.server");
          try {
            if (params.action === "connect") {
              const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
              const code = typeof body?.code === "string" ? body.code.trim() : "";
              if (!/^[\w.-]{10,400}$/.test(code)) return fail(400, "Nalepi kod iz Zoho API Console (Self Client → Generate Code).");
              const t = await exchangeCode(code);
              // Veza se čuva odmah: ako čitanje mejlova posle ne uspe, ne treba novi kod, dovoljno je „Osveži sada“.
              const { error } = await a.db.from("zoho_connections").upsert({ user_id: a.userId, refresh_token: t.refreshToken, dc: t.dc, account_id: null, last_error: null }, { onConflict: "user_id" });
              if (error) return fail(500, `Veza nije sačuvana: ${error.message}. Da li je migracija 0012 primenjena?`);
              try {
                const account = await mailAccount(t.dc, t.accessToken);
                await a.db.from("zoho_connections").update({ account_id: account.accountId, email: account.email, aliases: account.aliases }).eq("user_id", a.userId);
                const result = await syncUser(a.db, a.userId);
                return Response.json({ ok: true, email: account.email, result });
              } catch (e) {
                const msg = e instanceof Error ? e.message : String(e);
                await a.db.from("zoho_connections").update({ last_error: msg }).eq("user_id", a.userId);
                return fail(400, `Zoho je povezan, ali čitanje mejlova nije uspelo: ${msg}`);
              }
            }
            if (params.action === "sync") return Response.json({ ok: true, result: await syncUser(a.db, a.userId) });
            if (params.action === "disconnect") {
              await a.db.from("zoho_connections").delete().eq("user_id", a.userId);
              return Response.json({ ok: true });
            }
            return fail(404, "Nepoznata akcija.");
          } catch (e) {
            // Zoho nedostupan -> 502, greška u unosu/tokenu -> 400. Nikada goli 500.
            if (e instanceof ZohoNetworkError) return fail(502, e.message);
            if (e instanceof ZohoError) return fail(400, e.message);
            throw e;
          }
        } catch (e) {
          return fail(500, `Greška: ${e instanceof Error ? e.message : String(e)}`);
        }
      },
    },
  },
});
