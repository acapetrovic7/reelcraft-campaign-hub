import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Aperture, Check, ExternalLink, FileDown, Printer, RotateCcw, Clock } from "lucide-react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { ReportView } from "@/components/ReportView";
import { downloadInvoicePdf, formatMoney, type BuyerLike, type InvoiceLike, type IssuerLike } from "@/lib/invoice-pdf";
import { monthlyReport, type ReportCampaign, type ReportClient, type ReportCreative, type ReportMonth, type ReportRow } from "@/lib/report";

export const Route = createFileRoute("/portal/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Portal za klijente" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Portal,
});

type Creative = ReportCreative & { script: string | null; cta: string | null; brief: string | null; approval_status: string; approval_comment: string | null; approval_sent_at: string | null; approved_at: string | null; production_status: string; revision_count: number; due_date: string | null };
type Invoice = InvoiceLike & { id: string; paid_date: string | null };
type PortalData = {
  today: string;
  client: ReportClient & BuyerLike & { contact_name: string | null };
  issuer: IssuerLike;
  creatives: Creative[];
  invoices: Invoice[];
  campaigns: ReportCampaign[];
  reports: ReportRow[];
  months: ReportMonth[];
};
type Tab = "approve" | "report" | "invoices";

const KIND: Record<string, string> = { vsl: "VSL reel", static: "Static ad", ugc: "UGC", carousel: "Carousel" };
const day = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("sr-Latn-RS", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${iso.slice(0, 10)}T12:00:00`)) : "—");

function Portal() {
  const { token } = Route.useParams();
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("approve");
  const [month, setMonth] = useState("");

  const load = async () => {
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}`);
      const body = await res.json();
      if (!res.ok) { setError(body.error ?? "Portal nije dostupan."); return; }
      setData(body);
    } catch { setError("Portal trenutno nije dostupan. Pokušajte ponovo za par minuta."); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [token]);

  const pending = data?.creatives.filter((c) => c.approval_status === "sent") ?? [];
  const recent = data?.creatives.filter((c) => c.approval_status === "approved" || c.approval_status === "changes").sort((a, b) => (b.approved_at ?? b.approval_sent_at ?? "").localeCompare(a.approved_at ?? a.approval_sent_at ?? "")).slice(0, 6) ?? [];
  const reportMonths = useMemo(() => (data?.months ?? []).map((m) => m.month.slice(0, 7)).sort().reverse(), [data]);
  useEffect(() => { if (!month && reportMonths[0]) setMonth(reportMonths[0]); }, [reportMonths, month]);
  useEffect(() => { if (data && pending.length === 0 && tab === "approve" && reportMonths.length) setTab("report"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [data]);

  if (error) return <Shell agency=""><div className="py-24 text-center"><p className="text-lg font-medium">{error}</p><p className="mt-2 text-muted-foreground">Ako mislite da je ovo greška, javite se agenciji.</p></div></Shell>;
  if (!data) return <Shell agency=""><p className="py-24 text-center text-muted-foreground">Učitavanje…</p></Shell>;

  const report = month ? monthlyReport(month, { client: data.client, creatives: data.creatives, campaigns: data.campaigns, reports: data.reports, months: data.months }) : null;
  const unpaid = data.invoices.filter((i) => i.status === "unpaid");
  const agency = data.issuer.company_name ?? "";

  return (
    <Shell agency={agency}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground">Portal za klijenta</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-tight">{data.client.name}</h1>
        </div>
        <div className="segmented print:hidden" role="tablist" aria-label="Odeljci">
          <button type="button" role="tab" aria-pressed={tab === "approve"} aria-selected={tab === "approve"} onClick={() => setTab("approve")}>Odobravanje{pending.length > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-white">{pending.length}</span>}</button>
          <button type="button" role="tab" aria-pressed={tab === "report"} aria-selected={tab === "report"} onClick={() => setTab("report")}>Izveštaj</button>
          <button type="button" role="tab" aria-pressed={tab === "invoices"} aria-selected={tab === "invoices"} onClick={() => setTab("invoices")}>Fakture{unpaid.length > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-white">{unpaid.length}</span>}</button>
        </div>
      </div>

      <div className="mt-8">
        {tab === "approve" && (
          <div>
            <h2 className="text-lg font-medium">Čeka vaše odobrenje <span className="font-normal text-muted-foreground">{pending.length}</span></h2>
            {pending.length === 0 ? <p className="mt-4 rounded-2xl bg-secondary px-5 py-10 text-center text-muted-foreground">Trenutno nema kreativa za odobrenje. Javićemo vam kad stigne nova.</p> :
              <div className="mt-4 grid gap-4 lg:grid-cols-2">{pending.map((c) => <ApprovalCard key={c.id} creative={c} token={token} onDone={load} />)}</div>}
            {recent.length > 0 && <>
              <h2 className="mt-10 text-lg font-medium">Nedavno</h2>
              <ul className="mt-3 divide-y rounded-2xl border">{recent.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[15px]">
                  <span className="min-w-0 flex-1 font-medium">{c.title}</span>
                  {c.approval_status === "approved" ? <span className="inline-flex items-center gap-1.5 text-sm text-success"><Check className="h-4 w-4" />Odobreno</span> : <span className="inline-flex items-center gap-1.5 text-sm text-warning"><RotateCcw className="h-4 w-4" />Izmene u toku</span>}
                </li>
              ))}</ul>
            </>}
          </div>
        )}

        {tab === "report" && (
          reportMonths.length === 0 || !report ? <p className="rounded-2xl bg-secondary px-5 py-10 text-center text-muted-foreground">Prvi mesečni izveštaj još nije objavljen.</p> : (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold capitalize">Izveštaj · {report.title}</h2>
                <div className="flex gap-2 print:hidden">
                  <select aria-label="Mesec izveštaja" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-full border bg-background px-4 text-sm capitalize">
                    {reportMonths.map((m) => <option key={m} value={m}>{monthlyReport(m, { ...data, client: data.client }).title}</option>)}
                  </select>
                  <button type="button" className="pill-btn" onClick={() => window.print()}><Printer className="h-4 w-4" />Sačuvaj kao PDF</button>
                </div>
              </div>
              <ReportView report={report} businessType={data.client.business_type} />
            </div>
          )
        )}

        {tab === "invoices" && (
          data.invoices.length === 0 ? <p className="rounded-2xl bg-secondary px-5 py-10 text-center text-muted-foreground">Nema faktura.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] whitespace-nowrap text-[15px]">
                <thead><tr className="text-left text-sm text-muted-foreground [&>th]:bg-secondary [&>th]:px-4 [&>th]:py-3 [&>th]:font-normal"><th className="rounded-l-xl">Faktura</th><th>Izdata</th><th>Rok</th><th className="text-right">Iznos</th><th>Status</th><th className="rounded-r-xl" /></tr></thead>
                <tbody>{data.invoices.map((i) => {
                  const late = i.status === "unpaid" && i.due_date && i.due_date.slice(0, 10) < data.today;
                  return (
                    <tr key={i.id} className="border-b last:border-0">
                      <td className="px-4 py-3"><span className="font-medium">{i.invoice_number ?? "—"}</span><span className="block max-w-[260px] truncate text-sm text-muted-foreground">{i.description}</span></td>
                      <td className="px-4 py-3 text-muted-foreground">{day(i.issue_date ?? i.created_at)}</td>
                      <td className={`px-4 py-3 ${late ? "text-destructive" : "text-muted-foreground"}`}>{day(i.due_date)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMoney(Number(i.amount), i.currency)}</td>
                      <td className="px-4 py-3">{i.status === "paid" ? <span className="text-success">Plaćeno {i.paid_date ? day(i.paid_date) : ""}</span> : late ? <span className="text-destructive">Kasni</span> : <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-primary" />Čeka uplatu</span>}</td>
                      <td className="px-4 py-3 text-right"><button type="button" className="pill-btn h-9" onClick={() => downloadInvoicePdf({ invoice: i, buyer: data.client, issuer: data.issuer }).catch(() => toast.error("PDF nije napravljen"))}><FileDown className="h-4 w-4" />PDF</button></td>
                    </tr>
                  );
                })}</tbody>
              </table>
              {data.issuer.company_account && <p className="mt-4 text-sm text-muted-foreground">Uplata na račun {data.issuer.company_account}{data.issuer.company_bank ? ` (${data.issuer.company_bank})` : ""}, sa brojem fakture kao pozivom na broj.</p>}
            </div>
          )
        )}
      </div>
    </Shell>
  );
}

function Shell({ agency, children }: { agency: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen p-3 md:p-8">
      <div className="app-panel mx-auto max-w-5xl rounded-[1.75rem] px-5 py-6 md:px-10 md:py-9 print:shadow-none">
        <div className="mb-8 flex items-center gap-2 print:mb-4"><Aperture className="h-5 w-5" strokeWidth={2.4} /><span className="font-semibold">{agency || "Portal"}</span></div>
        {children}
      </div>
    </div>
  );
}

function ApprovalCard({ creative: c, token, onDone }: { creative: Creative; token: string; onDone: () => void }) {
  const [mode, setMode] = useState<"idle" | "changes">("idle");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [showScript, setShowScript] = useState(false);

  const send = async (decision: "approved" | "changes") => {
    if (decision === "changes" && !comment.trim()) { toast.error("Napišite šta treba izmeniti."); return; }
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creative_id: c.id, decision, comment }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Slanje nije uspelo.");
      toast.success(decision === "approved" ? "Hvala! Kreativa je odobrena." : "Hvala! Poslali smo vaše izmene timu.");
      onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Slanje nije uspelo."); }
    finally { setBusy(false); }
  };

  return (
    <article className="rounded-3xl bg-secondary p-2">
      <div className="rounded-[1.25rem] bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h3 className="font-medium">{c.title}</h3><p className="text-sm text-muted-foreground">{KIND[c.kind] ?? c.kind}{c.revision_count > 0 ? ` · ${c.revision_count}. verzija izmena` : ""}</p></div>
          {c.link && <a href={c.link} target="_blank" rel="noreferrer" className="pill-btn h-9 shrink-0">Pogledaj <ExternalLink className="h-3.5 w-3.5" /></a>}
        </div>
        {c.hook && <p className="mt-4 rounded-2xl bg-secondary px-4 py-3 text-[15px]"><span className="text-sm text-muted-foreground">Hook: </span>„{c.hook}“</p>}
        {(c.script || c.cta) && <button type="button" className="mt-3 text-sm text-primary" onClick={() => setShowScript(!showScript)}>{showScript ? "Sakrij scenario" : "Prikaži scenario"}</button>}
        {showScript && <div className="mt-2 whitespace-pre-wrap rounded-2xl border px-4 py-3 text-sm leading-relaxed">{c.script}{c.cta && <p className="mt-2"><span className="text-muted-foreground">CTA: </span>{c.cta}</p>}</div>}
        {mode === "changes" && <Textarea className="mt-4" rows={3} autoFocus placeholder="Šta treba izmeniti? Npr. kraći uvod, drugi tekst na kraju…" value={comment} onChange={(e) => setComment(e.target.value)} aria-label="Komentar za izmene" />}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {mode === "idle" ? <>
            <button type="button" className="pill-btn" disabled={busy} onClick={() => setMode("changes")}><RotateCcw className="h-4 w-4" />Traži izmene</button>
            <button type="button" disabled={busy} onClick={() => send("approved")} className="flex h-10 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-medium text-white shadow-lg hover:opacity-90 disabled:opacity-50"><Check className="h-4 w-4" />Odobri</button>
          </> : <>
            <button type="button" className="pill-btn" disabled={busy} onClick={() => setMode("idle")}>Odustani</button>
            <button type="button" disabled={busy} onClick={() => send("changes")} className="flex h-10 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-medium text-white shadow-lg hover:opacity-90 disabled:opacity-50">Pošalji izmene</button>
          </>}
        </div>
      </div>
    </article>
  );
}
