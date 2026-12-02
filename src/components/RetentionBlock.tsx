import { Link } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { settingsFields } from "@/lib/fields";
import { CHURN_REASONS, belgradeToday, eur, fmtDate, labelOf, useRows } from "@/lib/crm";
import { retentionMetrics } from "@/lib/retention";

const CHECKPOINT_HINT: Record<number, string> = {
  30: "pokaži prve pobednike i plan testiranja",
  60: "uporedi KPI sa ciljem, predloži skaliranje",
  90: "strateški poziv: rezultati kvartala + sledeći korak (veći paket?)",
};

export function RetentionBlock() {
  const clients = useRows("clients").data ?? [];
  const settings = (useRows("agency_settings").data ?? [])[0];
  const dlg = useDialog();
  const today = belgradeToday();
  const r = retentionMetrics(clients, today);
  const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);

  return (
    <section className="dashboard-section mb-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Retencija i vrednost klijenata</h2>
        <Button size="sm" variant="ghost" onClick={() => (settings ? dlg.edit({ ...settings }) : dlg.create({ hourly_cost: 15, target_margin_pct: 40, invoice_due_days: 7 }))}>
          <Settings2 className="h-4 w-4" /> Podešavanja profitabilnosti
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="MRR (aktivni)" value={eur(r.mrr)} hint={`${r.activeCount} aktivnih · ${r.pausedCount} pauziranih`} />
        <Stat label="Churn · 90 dana" value={pct(r.churnRate90)} hint={r.churned90 ? `${r.churned90} klijenata · −${eur(r.churnedMrr90)} MRR` : "nijedan odlazak"} />
        <Stat label="Prosečno trajanje" value={r.avgTenureMonths == null ? "—" : `${r.avgTenureMonths.toFixed(1)} mes.`} hint="od početka saradnje" />
        <Stat label="LTV klijenta" value={r.ltv == null ? "—" : eur(r.ltv)} hint="prosečan retainer × trajanje" />
      </div>
      <div className="mt-4 grid gap-4 text-sm md:grid-cols-3">
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Kontrolne tačke (30/60/90 dana)</h3>
          {r.checkpoints.length === 0 ? <p className="text-xs text-muted-foreground">Nema u naredne 2 nedelje.</p> : (
            <ul className="space-y-1.5">{r.checkpoints.map((c) => (
              <li key={`${c.client.id}-${c.day}`}>
                <Link to="/klijenti/$id" params={{ id: c.client.id }} className="font-medium hover:text-primary">{c.client.name}</Link>
                <span className={c.inDays < 0 ? "text-destructive" : "text-muted-foreground"}> · {c.day}. dan · {c.inDays < 0 ? `propušteno pre ${-c.inDays} d` : c.inDays === 0 ? "danas" : `za ${c.inDays} d`}</span>
                <div className="text-xs text-muted-foreground">{CHECKPOINT_HINT[c.day]}</div>
              </li>))}</ul>)}
        </div>
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Ugovori ističu</h3>
          {r.endingSoon.length === 0 ? <p className="text-xs text-muted-foreground">Nijedan u okviru otkaznog roka.</p> : (
            <ul className="space-y-1.5">{r.endingSoon.map((c) => (
              <li key={c.id}><Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">{c.name}</Link>
                <span className="text-warning"> · {fmtDate(c.contract_end)}</span> <span className="text-xs text-muted-foreground">— zakaži razgovor o produženju</span></li>))}</ul>)}
        </div>
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Zašto klijenti odlaze</h3>
          {r.reasons.length === 0 ? <p className="text-xs text-muted-foreground">Još nema odlazaka. Kad klijent ode, upiši razlog u njegov profil.</p> : (
            <ul className="space-y-1">{r.reasons.map(([reason, n]) => (
              <li key={reason} className="flex justify-between"><span>{reason === "unknown" ? "Nije upisan razlog" : labelOf(CHURN_REASONS, reason)}</span><span className="tabular-nums">{n}</span></li>))}</ul>)}
        </div>
      </div>
      {!settings && <p className="mt-3 text-xs text-muted-foreground">Savet: unesi internu cenu sata u „Podešavanja profitabilnosti“ da bi marža po klijentu uračunala i vreme tima.</p>}
      <RecordDialog table="agency_settings" title="podešavanja profitabilnosti" fields={settingsFields} {...dlg} />
    </section>
  );
}
