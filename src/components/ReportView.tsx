import { ExternalLink, Trophy } from "lucide-react";
import type { MonthlyReport } from "@/lib/report";

const eur = (n: number) => new Intl.NumberFormat("sr-RS", { style: "currency", currency: "EUR", maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);
const KIND: Record<string, string> = { vsl: "VSL reel", static: "Static ad", ugc: "UGC", carousel: "Carousel" };

/** Mesečni izveštaj za klijenta. Isti prikaz u portalu i u pregledu u CRM-u. */
export function ReportView({ report, businessType }: { report: MonthlyReport; businessType: string }) {
  const leadGen = businessType === "leadgen" || businessType === "local" || (report.leads > 0 && report.purchases === 0);
  const kpis: [string, string, (string | undefined)?][] = [["Potrošnja na oglase", report.hasNumbers ? eur(report.spend) : "—"]];
  if (leadGen) {
    kpis.push(["Leadovi", report.hasNumbers ? String(report.leads) : "—", report.qualifiedLeads ? `${report.qualifiedLeads} kvalifikovanih` : undefined]);
    kpis.push(["Cena po leadu", report.cpl != null ? eur(report.cpl) : "—", report.bookedCalls ? `${report.bookedCalls} zakazanih poziva` : undefined]);
  } else {
    kpis.push(["Prihod iz oglasa", report.hasNumbers ? eur(report.revenue) : "—", report.purchases ? `${report.purchases} kupovina` : undefined]);
    kpis.push(["ROAS", report.roas != null ? `${report.roas.toFixed(2)}x` : "—", report.cpa != null ? `CPA ${eur(report.cpa)}` : undefined]);
  }
  const quota = report.quotaVideo + report.quotaStatic;
  kpis.push(["Isporučene kreative", String(report.delivered.length), quota ? `paket: ${report.quotaVideo} video${report.quotaStatic ? ` + ${report.quotaStatic} static` : ""}` : undefined]);

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([label, value, hint]) => (
          <div key={label} className="rounded-2xl bg-secondary p-4 sm:p-5">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums sm:text-[1.75rem]">{value}</p>
            {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
          </div>
        ))}
      </div>
      {!report.hasNumbers && <p className="text-sm text-muted-foreground">Rezultati oglasa za ovaj mesec još nisu uneti.</p>}

      {(report.summary || report.nextSteps) && (
        <div className="grid gap-4 md:grid-cols-2">
          {report.summary && <div><h3 className="mb-2 font-medium">Šta smo uradili i šta smo naučili</h3><p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">{report.summary}</p></div>}
          {report.nextSteps && <div><h3 className="mb-2 font-medium">Plan za sledeći mesec</h3><p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">{report.nextSteps}</p></div>}
        </div>
      )}

      <div>
        <h3 className="mb-3 font-medium">Isporučene kreative <span className="font-normal text-muted-foreground">{report.delivered.length}</span></h3>
        {report.delivered.length === 0 ? <p className="text-sm text-muted-foreground">Nema završenih kreativa u ovom mesecu.</p> : (
          <ul className="divide-y rounded-2xl border">
            {report.delivered.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[15px]">
                {c.result_status === "winner" && <Trophy className="h-4 w-4 text-warning" aria-label="Winner" />}
                <span className="min-w-0 flex-1"><span className="font-medium">{c.title}</span>{c.hook && <span className="block text-sm text-muted-foreground">„{c.hook}“</span>}</span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{KIND[c.kind] ?? c.kind}</span>
                {c.test_roas != null && <span className="text-sm tabular-nums text-muted-foreground">ROAS {Number(c.test_roas).toFixed(2)}x</span>}
                {c.link && <a href={c.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary print:hidden">Pogledaj <ExternalLink className="h-3.5 w-3.5" /></a>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {report.winners.length > 0 && (
        <div className="rounded-2xl bg-warning/10 p-5">
          <h3 className="mb-2 flex items-center gap-2 font-medium"><Trophy className="h-4 w-4 text-warning" />Najbolje kreative meseca</h3>
          <ul className="space-y-1.5 text-[15px]">{report.winners.map((w) => <li key={w.id}><span className="font-medium">{w.title}</span>{w.winner_reason && <span className="text-muted-foreground"> · {w.winner_reason}</span>}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
