import { createFileRoute } from "@tanstack/react-router";
import { isLoginText, isLoginWall, nameFromHandle, pagePluginUrl, parseLink, parsePagePlugin, parseProspectPage } from "@/lib/prospect-link";

const fail = (status: number, error: string) => Response.json({ error }, { status });
const MAX_BYTES = 1_500_000;

/** Ne puštamo zahteve ka lokalnim i privatnim adresama. */
function isPrivateHost(host: string) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "0.0.0.0" || h.includes(":") ||
    /^(127|10)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h);
}

async function fetchPage(url: string): Promise<string | null> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const u = new URL(current);
    if (!/^https?:$/.test(u.protocol) || isPrivateHost(u.hostname)) return null;
    const res = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; AdDesk/1.0; +prospekti)", accept: "text/html,application/xhtml+xml", "accept-language": "en-US,en;q=0.8" },
    });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) return null;
      current = new URL(next, current).toString();
      continue;
    }
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html") || !res.body) return null;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    await reader.cancel().catch(() => undefined);
    const all = new Uint8Array(size);
    let off = 0;
    for (const c of chunks) { all.set(c.subarray(0, Math.min(c.length, size - off)), off); off += c.length; if (off >= size) break; }
    return new TextDecoder("utf-8").decode(all);
  }
  return null;
}

/**
 * Pravi nacrt prospekta iz linka. POST /api/prospect/link { url } sa "Authorization: Bearer <Supabase token>".
 * Ništa ne upisuje u bazu: korisnik pregleda i dopuni nacrt, pa ga sačuva.
 */
export const Route = createFileRoute("/api/prospect/link")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return fail(401, "Niste prijavljeni.");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: auth } = await (supabaseAdmin as any).auth.getUser(token);
        if (!auth?.user?.id) return fail(401, "Sesija je istekla, prijavite se ponovo.");

        const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
        const link = typeof body?.url === "string" && body.url.length < 2000 ? parseLink(body.url) : null;
        if (!link) return fail(400, "To ne liči na link. Nalepi link Facebook stranice, Instagram naloga ili sajta.");

        let html: string | null = null;
        try {
          html = await fetchPage(link.url);
        } catch {
          html = null; // FB/IG često traže prijavu ili ne odgovore na vreme: ime uzimamo iz linka
        }
        const draft = parseProspectPage(link, html);
        let read = !!html && !(link.kind !== "website" && isLoginWall(html)) && (!link.handle || draft.name !== nameFromHandle(link.handle) || !!draft.product);

        // Facebook je tražio prijavu: probamo javni „page plugin“ (ime i broj pratilaca).
        if (link.kind === "facebook" && !read) {
          try {
            const plugin = await fetchPage(pagePluginUrl(link.url));
            const info = plugin ? parsePagePlugin(plugin) : null;
            if (info?.name && !isLoginText(info.name)) { draft.name = info.name; read = true; }
            if (info?.fans) { draft.notes = `Facebook: ${info.fans}`; read = true; }
          } catch {
            // ostaje ime iz linka
          }
        }
        if (read && draft.notes?.startsWith("Stranica nije mogla")) draft.notes = draft.notes.split("\n").filter((l) => !l.startsWith("Stranica nije mogla")).join("\n") || null;
        return Response.json({ draft, read, kind: link.kind });
      },
    },
  },
});
