import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, EyeOff, FilePen, Loader2, Mail, Plus, RefreshCw, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Stat } from "@/components/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { useRows, type Row } from "@/lib/crm";
import { STATUS_LABEL, type PipelineStatus } from "@/lib/mail-pipeline";

export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({ meta: [{ title: "Mejl pipeline — AdDesk CRM" }, { name: "description", content: "Prospekti rangirani po prepisci iz Zoho Mail-a." }] }),
  component: Pipeline,
});

type Entry = Row<"email_pipeline">;
type Status = { configured: boolean; connected: boolean; email?: string | null; last_sync_at?: string | null; last_error?: string | null };

const TONE: Record<string, string> = {
  hot: "bg-destructive/10 text-destructive", form: "bg-destructive/10 text-destructive", warm: "bg-warning/15 text-warning",
  replied: "bg-primary/10 text-primary", followup: "bg-primary/10 text-primary", waiting: "bg-secondary text-muted-foreground",
  cold: "bg-secondary text-muted-foreground", declined: "bg-secondary text-muted-foreground line-through", bounced: "bg-secondary text-muted-foreground",
};
const VIEWS = [
  { value: "active", label: "Aktivni" },
  { value: "me", label: "Na tebi je red" },
  { value: "followup", label: "Follow-up" },
  { value: "waiting", label: "Čekaju" },
  { value: "closed", label: "Zatvoreni" },
  { value: "new", label: "Nisu u CRM-u" },
] as const;
type View = (typeof VIEWS)[number]["value"];
const inView = (e: Entry, v: View) => {
  if (e.dismissed) return false;
  switch (v) {
    case "me": return e.status === "hot" || e.status === "form";
    case "followup": return e.status === "followup" || (e.status === "warm") || e.drafts_pending > 0;
    case "waiting": return e.status === "waiting";
    case "closed": return ["declined", "bounced", "cold"].includes(e.status);
    case "new": return !e.client_id && !["declined", "bounced"].includes(e.status);
    default: return !["declined", "bounced", "cold"].includes(e.status);
  }
};

async function call(path: string, init?: RequestInit) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Greška ${res.status}`);
  return body;
}

const ago = (iso: string | null) => {
  if (!iso) return null;
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return d <= 0 ? "danas" : d === 1 ? "juče" : `pre ${d} dana`;
};
const nameOf = (e: Entry) => e.company || e.display_name || (e.email.split("@")[1]?.split(".")[0] ?? e.email).replace(/^\w/, (x) => x.toUpperCase());

function Pipeline() {
  const qc = useQueryClient();
  const entries = useRows("email_pipeline");
  const clients = useRows("clients").data ?? [];
  const status = useQuery({ queryKey: ["zoho-status"], queryFn: () => call("/api/zoho/status") as Promise<Status> });
  const [view, setView] = useState<View>("active");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const all = entries.data ?? [];
  const list = useMemo(() => all
    .filter((e) => inView(e, view))
    .filter((e) => !q || `${e.company ?? ""} ${e.display_name ?? ""} ${e.email}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.score - a.score), [all, view, q]);
  const live = all.filter((e) => !e.dismissed);
  const count = (s: string[]) => live.filter((e) => s.includes(e.status)).length;
  const clientOf = (id: string | null) => clients.find((c) => c.id === id);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["email_pipeline"] }); qc.invalidateQueries({ queryKey: ["clients"] }); qc.invalidateQueries({ queryKey: ["tasks"] }); qc.invalidateQueries({ queryKey: ["zoho-status"] }); };

  const sync = async () => {
    setBusy(true);
    try {
      const { result } = await call("/api/zoho/sync", { method: "POST" });
      toast.success(`Pročitano ${result.messages} mejlova · ${result.contacts} kontakata · ${result.replies} novih odgovora · ${result.tasks} novih zadataka`);
      refresh();
    } catch (e) { toast.error((e as Error).message); refresh(); } finally { setBusy(false); }
  };

  const addToCrm = async (list: Entry[]) => {
    let added = 0;
    for (const e of list) {
      const { data, error } = await supabase.from("clients").insert({
        name: nameOf(e), email: e.email, phone: e.phone, stage: "contacted", business_type: "ecommerce", contact_channel: "email",
        source: e.source === "form" ? "Sajt (forma)" : "Zoho mejl", followup_count: e.sent_count,
        last_contact_date: e.last_sent_at?.slice(0, 10) ?? null, next_step: e.status === "hot" || e.status === "form" ? "Odgovori na mejl" : null,
      }).select("id").single();
      if (error || !data) { toast.error(error?.message ?? "Nije dodat"); break; }
      await supabase.from("email_pipeline").update({ client_id: data.id }).eq("id", e.id);
      added++;
    }
    if (added) toast.success(added === 1 ? "Dodat u CRM kao lead" : `Dodato u CRM: ${added}`);
    refresh();
  };
  const dismiss = async (e: Entry) => { await supabase.from("email_pipeline").update({ dismissed: true }).eq("id", e.id); refresh(); };
  const unlinked = live.filter((e) => inView(e, "new"));

  return (
    <div>
      <PageHeader
        title="Mejl pipeline"
        subtitle="CRM svako jutro čita tvoj Zoho Mail: ko je odgovorio, ko je zainteresovan, kome treba follow-up i kome se mejl vratio. Leadove ažurira sam, a za svaki nov odgovor pravi zadatak."
        action={status.data?.connected ? <Button onClick={sync} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{busy ? "Čitam mejlove…" : "Osveži sada"}</Button> : undefined}
      />

      <ZohoCard status={status.data} loading={status.isLoading} onChange={refresh} />

      {status.data?.connected && <>
        <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Na tebi je red" value={count(["hot", "form"])} hint="odgovorili ili upit sa sajta" />
          <Stat label="Zainteresovani" value={count(["warm"])} hint="čeka se njihov odgovor" />
          <Stat label="Za follow-up" value={count(["followup"])} hint={`${live.filter((e) => e.drafts_pending > 0).length} sa follow-upom u nacrtima`} />
          <Stat label="Odgovorilo" value={`${live.filter((e) => e.in_count > 0 && e.source === "outreach").length} / ${live.filter((e) => e.source === "outreach").length}`} hint="od svih kojima si pisao" />
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="segmented">{VIEWS.map((v) => <button key={v.value} type="button" aria-pressed={view === v.value} onClick={() => setView(v.value)}>{v.label}{v.value === "new" && unlinked.length ? ` (${unlinked.length})` : ""}</button>)}</div>
          <Input aria-label="Pretraga" placeholder="Pretraži firmu ili mejl…" className="h-9 max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
          {view === "new" && unlinked.length > 1 && <Button size="sm" variant="secondary" onClick={() => addToCrm(unlinked)}><Plus className="h-4 w-4" />Dodaj sve u CRM ({unlinked.length})</Button>}
        </div>

        {entries.isLoading ? <p className="text-sm text-muted-foreground">Učitavam…</p> : list.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{all.length ? "Nema kontakata u ovom prikazu." : "Još nema podataka. Klikni „Osveži sada“."}</div>
        ) : (
          <ul className="space-y-2">{list.map((e) => {
            const client = clientOf(e.client_id);
            return (
              <li key={e.id} className="rounded-2xl border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-start gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums ${e.score >= 75 ? "bg-destructive/10 text-destructive" : e.score >= 40 ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`} title="Skor (0–100)">{e.score}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {client ? <Link to="/klijenti/$id" params={{ id: client.id }} className="font-medium hover:text-primary">{client.name}</Link> : <span className="font-medium">{nameOf(e)}</span>}
                      <span className={`rounded-full px-2 py-0.5 text-xs ${TONE[e.status] ?? "bg-secondary"}`}>{STATUS_LABEL[e.status as PipelineStatus] ?? e.status}</span>
                      {e.drafts_pending > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs text-warning"><FilePen className="h-3 w-3" />follow-up u nacrtima, nije poslat</span>}
                      {!client && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">nije u CRM-u</span>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <a href={`mailto:${e.email}`} className="hover:text-primary">{e.email}</a>
                      {e.phone && ` · ${e.phone}`}
                      {e.sent_count > 0 && ` · poslato ${e.sent_count}× (poslednji ${ago(e.last_sent_at)})`}
                      {e.in_count > 0 && ` · odgovor ${ago(e.last_in_at)}`}
                    </p>
                    {e.last_in_summary && e.in_count > 0 && <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-[13px] leading-relaxed">„{e.last_in_summary}“</p>}
                    {e.source === "form" && e.last_in_summary && <p className="mt-2 text-xs text-muted-foreground">{e.last_in_summary} · {ago(e.last_in_at)}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!client && <Button size="sm" variant="secondary" onClick={() => addToCrm([e])}><Plus className="h-4 w-4" />Dodaj u CRM</Button>}
                    <Button size="icon" variant="ghost" aria-label={`Sakrij ${nameOf(e)}`} title="Sakrij iz liste" onClick={() => dismiss(e)}><EyeOff className="h-4 w-4" /></Button>
                  </div>
                </div>
              </li>
            );
          })}</ul>
        )}
      </>}
    </div>
  );
}

function ZohoCard({ status, loading, onChange }: { status: Status | undefined; loading: boolean; onChange: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading) return <p className="mb-5 text-sm text-muted-foreground">Proveravam Zoho vezu…</p>;
  if (!status) return <p className="mb-5 text-sm text-destructive">Ne mogu da proverim Zoho vezu. Osveži stranicu.</p>;

  if (status.connected) return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm">
      <Mail className="h-4 w-4 text-primary" />
      <span>Povezano sa <b>{status.email ?? "Zoho Mail"}</b> · poslednje čitanje: {status.last_sync_at ? new Date(status.last_sync_at).toLocaleString("sr-RS", { dateStyle: "medium", timeStyle: "short" }) : "još nije"} · CRM ga čita svako jutro</span>
      {status.last_error && <span className="inline-flex items-center gap-1 text-destructive"><AlertTriangle className="h-4 w-4" />{status.last_error}</span>}
      <Button size="sm" variant="ghost" className="ml-auto" onClick={async () => { if (!confirm("Prekinuti vezu sa Zoho Mail-om? Lista ostaje, ali se više ne osvežava.")) return; await call("/api/zoho/disconnect", { method: "POST" }); onChange(); }}><Unplug className="h-4 w-4" />Prekini vezu</Button>
    </div>
  );

  const connect = async () => {
    setBusy(true);
    try {
      const r = await call("/api/zoho/connect", { method: "POST", body: JSON.stringify({ code }) });
      toast.success(`Povezano sa ${r.email}. Pročitano ${r.result.messages} mejlova, ${r.result.contacts} kontakata.`);
      setCode("");
      onChange();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="mb-5 rounded-2xl border bg-card p-5 text-sm">
      <h2 className="mb-3 flex items-center gap-2 font-medium"><Mail className="h-4 w-4 text-primary" />Poveži Zoho Mail (jednom)</h2>
      <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
        <li>Otvori <a className="text-primary underline" href="https://api-console.zoho.eu/" target="_blank" rel="noreferrer">api-console.zoho.eu</a> → <b>Add Client</b> → <b>Self Client</b> → <b>Create</b>.</li>
        <li className={status.configured ? "line-through opacity-60" : ""}>Na kartici <b>Client Secret</b> kopiraj Client ID i Client Secret u Lovable → Settings → Secrets kao <code>ZOHO_CLIENT_ID</code> i <code>ZOHO_CLIENT_SECRET</code>.{status.configured && " ✓"}</li>
        <li>Na kartici <b>Generate Code</b> u polje Scope nalepi <code className="select-all rounded bg-secondary px-1">ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.READ</code>, izaberi <b>10 minutes</b>, upiši bilo koji opis i klikni <b>Create</b>.</li>
        <li>Kopiraj dobijeni kod, nalepi ga ovde i klikni <b>Poveži</b> (kod važi 10 minuta).</li>
      </ol>
      {!status.configured && <p className="mt-3 text-warning">Ključevi još nisu dodati u Lovable Secrets (korak 2).</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Input aria-label="Zoho kod" value={code} onChange={(e) => setCode(e.target.value)} placeholder="1000.abc123…" className="h-9 max-w-md" />
        <Button disabled={busy || !code.trim() || !status.configured} onClick={connect}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}{busy ? "Povezujem i čitam…" : "Poveži"}</Button>
      </div>
    </div>
  );
}
