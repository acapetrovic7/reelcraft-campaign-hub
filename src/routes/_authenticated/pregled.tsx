import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Stat } from "@/components/PageHeader";
import { campaignMetrics, eur, fmtDate, isOverdue, labelOf, CREATIVE_STATUSES, useRows, useSave } from "@/lib/crm";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/_authenticated/pregled")({
  head: () => ({
    meta: [
      { title: "Pregled — AdDesk CRM" },
      { name: "description", content: "Pregled agencije: prihod, kampanje, kreative i zadaci." },
      { property: "og:title", content: "Pregled — AdDesk CRM" },
      { property: "og:description", content: "Pregled agencije: prihod, kampanje, kreative i zadaci." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const clients = useRows("clients").data ?? [];
  const campaigns = useRows("campaigns").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const invoices = useRows("invoices").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const saveTask = useSave("tasks");

  const active = clients.filter((c) => c.stage === "active");
  const mrr = active.reduce((s, c) => s + Number(c.monthly_fee), 0);
  const pipeline = clients.filter((c) => ["lead", "contacted", "call", "proposal"].includes(c.stage));
  const unpaid = invoices.filter((i) => i.status === "unpaid");
  const live = campaigns.filter((c) => ["testing", "active", "scaling"].includes(c.status));
  const spend = live.reduce((s, c) => s + Number(c.spend), 0);
  const revenue = live.reduce((s, c) => s + Number(c.revenue), 0);
  const roas = spend > 0 ? (revenue / spend).toFixed(2) + "x" : "—";
  const inProd = creatives.filter((c) => ["idea", "script", "shooting", "editing", "review"].includes(c.status));
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name;

  return (
    <div>
      <PageHeader title="Pregled" subtitle="Stanje agencije u jednom pogledu." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Mesečni prihod (MRR)" value={eur(mrr)} hint={`${active.length} aktivnih klijenata`} />
        <Stat label="Pipeline" value={pipeline.length} hint="potencijalnih klijenata" />
        <Stat label="Neplaćeno" value={eur(unpaid.reduce((s, i) => s + Number(i.amount), 0))} hint={`${unpaid.length} faktura`} />
        <Stat label="ROAS aktivnih kampanja" value={roas} hint={`${eur(spend)} potrošeno`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex justify-between">
            <h2 className="font-semibold">Zadaci</h2>
            <Link to="/zadaci" className="text-sm text-primary">Svi →</Link>
          </div>
          {openTasks.length === 0 && <p className="text-sm text-muted-foreground">Nema otvorenih zadataka 🎉</p>}
          <ul className="space-y-2">
            {openTasks.slice(0, 7).map((t) => (
              <li key={t.id} className="flex items-center gap-3 text-sm">
                <Checkbox onCheckedChange={() => saveTask.mutate({ id: t.id, values: { done: true } })} />
                <span className="flex-1">{t.title}</span>
                {clientName(t.client_id) && <span className="text-xs text-muted-foreground">{clientName(t.client_id)}</span>}
                <span className={isOverdue(t.due_date) ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                  {fmtDate(t.due_date)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex justify-between">
            <h2 className="font-semibold">Kreative u produkciji</h2>
            <Link to="/kreative" className="text-sm text-primary">Sve →</Link>
          </div>
          {inProd.length === 0 && <p className="text-sm text-muted-foreground">Nema kreativa u izradi.</p>}
          <ul className="space-y-2">
            {inProd.slice(0, 7).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                <span>{c.title}</span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs">{labelOf(CREATIVE_STATUSES, c.status)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex justify-between">
            <h2 className="font-semibold">Aktivne kampanje</h2>
            <Link to="/kampanje" className="text-sm text-primary">Sve →</Link>
          </div>
          {live.length === 0 && <p className="text-sm text-muted-foreground">Nema aktivnih kampanja.</p>}
          <div className="grid gap-3 md:grid-cols-3">
            {live.slice(0, 6).map((c) => {
              const m = campaignMetrics(c);
              return (
                <div key={c.id} className="rounded-lg border p-4">
                  <div className="text-sm font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{clientName(c.client_id) ?? "—"}</div>
                  <div className="mt-3 flex gap-4 text-sm">
                    <span>{eur(c.spend)}</span>
                    {m.roas != null && <span className="text-primary">{m.roas.toFixed(2)}x</span>}
                    {m.cpl != null && <span>CPL {eur(m.cpl)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
