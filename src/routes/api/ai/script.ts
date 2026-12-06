import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod/v4";
import { SCRIPT_SYSTEM, scriptPrompt, type AiClient, type AiReference, type AiScriptRequest } from "@/lib/ai-script";

const Output = z.object({
  title: z.string().describe("Kratak radni naziv kreative, do 50 znakova"),
  hooks: z.array(z.object({ type: z.string().describe("Tip hooka, npr. problem, rezultat, pitanje"), text: z.string() })).describe("5 različitih hookova"),
  script: z.string().describe("Cela skripta po scenama (ili tekstovi za static oglas)"),
  cta: z.string().describe("Poziv na akciju na kraju"),
  notes: z.string().describe("Zašto ovaj ugao i šta testirati kao varijaciju"),
});

const Input = z.object({
  clientId: z.string().min(1),
  kind: z.string().min(1),
  hookType: z.string().optional(),
  hook: z.string().optional(),
  audience: z.string().optional(),
  problem: z.string().optional(),
  result: z.string().optional(),
  offer: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * AI pisač skripti. POST /api/ai/script sa "Authorization: Bearer <Supabase access token>".
 * Ključ za Claude se čita iz ANTHROPIC_API_KEY (Lovable → Secrets), nikad ne ide u browser.
 */
export const Route = createFileRoute("/api/ai/script")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!process.env["ANTHROPIC_API_KEY"]) return fail(503, "AI nije podešen: dodaj ANTHROPIC_API_KEY u Lovable → Secrets.");
        const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return fail(401, "Niste prijavljeni.");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const db = supabaseAdmin as any;
        const { data: auth } = await db.auth.getUser(token);
        const userId: string | undefined = auth?.user?.id;
        if (!userId) return fail(401, "Sesija je istekla, prijavite se ponovo.");

        const parsed = Input.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return fail(400, "Neispravan zahtev.");
        const req = parsed.data as AiScriptRequest;

        const { data: client } = await db.from("clients").select("id,user_id,name,product,angle,segment,business_type,primary_kpi,kpi_target,collaboration_goal").eq("id", req.clientId).maybeSingle();
        if (!client || client.user_id !== userId) return fail(404, "Klijent nije pronađen.");
        const { data: winners } = await db.from("creatives").select("title,hook,script,winner_reason").eq("client_id", client.id).eq("result_status", "winner").eq("is_template", false).order("created_at", { ascending: false }).limit(3);
        const references: AiReference[] = (winners ?? []).map((w: { title: string; hook: string | null; script: string | null; winner_reason: string | null }) => ({ title: w.title, hook: w.hook, script: w.script, reason: w.winner_reason }));

        const { default: Anthropic } = await import("@anthropic-ai/sdk");
        const { betaZodOutputFormat } = await import("@anthropic-ai/sdk/helpers/beta/zod");
        const anthropic = new Anthropic();
        try {
          const response = await anthropic.beta.messages.parse({
            model: "claude-opus-5-5",
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: SCRIPT_SYSTEM,
            messages: [{ role: "user", content: scriptPrompt(req, client as AiClient, references) }],
            output_config: { format: betaZodOutputFormat(Output) },
          });
          if (response.stop_reason === "refusal") return fail(422, "AI je odbio ovaj zahtev. Probaj da preformulišeš ponudu ili napomene.");
          if (!response.parsed_output) return fail(502, "AI nije vratio skriptu. Pokušaj ponovo.");
          return Response.json(response.parsed_output);
        } catch (e) {
          if (e instanceof Anthropic.AuthenticationError) return fail(503, "ANTHROPIC_API_KEY nije ispravan.");
          if (e instanceof Anthropic.RateLimitError) return fail(429, "Previše zahteva ka AI-ju, sačekaj minut.");
          if (e instanceof Anthropic.APIError) return fail(502, `AI greška (${e.status ?? "mreža"}). Pokušaj ponovo.`);
          throw e;
        }
      },
    },
  },
});
