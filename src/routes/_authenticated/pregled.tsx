import { createFileRoute, Link } from "@tanstack/react-router";
import { Stat } from "@/components/PageHeader";
import { belgradeToday, campaignMetrics, eur, fmtDate, isOverdue, labelOf, CREATIVE_STATUSES, useRows, useSave, plural } from "@/lib/crm";
import { ClientHealthBlock } from "@/components/ClientHealth";
import { RetentionBlock } from "@/components/RetentionBlock";
import { TodayContacts } from "@/components/Followup";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Plus, Clapperboard, CheckSquare, Megaphone } from "lucide-react";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { taskFields } from "@/lib/fields";
import { contractedRetainers } from "@/lib/operations";
import { calendarItems } from "@/lib/agency";
import { ReceivablesHero } from "@/components/ReceivablesHero";

export const Route = createFileRoute("/_authenticated/pregled")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
  const taskDialog = useDialog();

  const today = belgradeToday();
  const events = useRows("calendar_events").data ?? [];
  const active = clients.filter((c) => c.stage === "active" && !c.archived);
  const mrr = contractedRetainers(clients);
  const pipeline = clients.filter((c) => !c.archived && ["lead", "contacted", "call", "proposal"].includes(c.stage));
  const unpaid = invoices.filter((i) => i.status === "unpaid");
  const live = campaigns.filter((c) => ["testing", "active", "scaling"].includes(c.status));
  const salesCampaigns = live.filter((c) => c.objective === "sales");
  const spend = salesCampaigns.reduce((s, c) => s + Number(c.spend), 0);
  const revenue = salesCampaigns.reduce((s, c) => s + Number(c.revenue), 0);
  const roas = spend > 0 ? (revenue / spend).toFixed(2) + "x" : "—";
  const inProd = creatives.filter((c) => !c.is_template && ["idea", "script", "shooting", "editing", "review"].includes(c.production_status));
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name;

  return (
    <div>
      <ReceivablesHero invoices={invoices} clients={clients} />
      <section className="dashboard-section mb-5 mt-8"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-medium">Zahteva pažnju</h2><Button variant="default" className="rounded-full" onClick={() => taskDialog.create()}><Plus /> Novi zadatak</Button></div><div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
        <Link to="/zadaci" className="text-destructive">Kasni zadataka: {tasks.filter((t) => !t.done && isOverdue(t.due_date)).length}</Link>
        <Link to="/kalendar" className="text-primary">Danas: {calendarItems(events,tasks,creatives,clients).filter((i) => i.date === today).length}</Link>
        <Link to="/leadovi" className="text-warning">Kasni kontakt: {pipeline.filter((c) => isOverdue(c.next_contact_date)).length}</Link>
        <Link to="/kreative" className="text-primary">Na odobrenju: {creatives.filter((c) => c.production_status === "review").length}</Link>
        <Link to="/zadaci" className="text-warning">Onboarding otvoren: {tasks.filter((t) => !t.done && t.onboarding_item).length}</Link>
        <Link to="/fakture" className="text-destructive">Dospelo neplaćeno: {unpaid.filter((i) => isOverdue(i.due_date)).length}</Link>
      </div></section>
      <TodayContacts />
      <ClientHealthBlock />
      <RetentionBlock />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Ugovoreni mesečni retaineri" value={eur(mrr)} hint={plural(active.length, "aktivan klijent", "aktivna klijenta", "aktivnih klijenata")} />
        <Stat label="Pipeline" value={pipeline.length} hint="potencijalnih klijenata" />
        <Stat label="Neplaćeno" value={eur(unpaid.reduce((s, i) => s + Number(i.amount), 0))} hint={`${unpaid.length} faktura`} />
        <Stat label="Istorijski ROAS · prodaja" value={roas} hint={`${eur(spend)} potrošeno`} />
      </div>

      
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="dashboard-section">
          <div className="mb-4 flex justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium"><CheckSquare className="h-4 w-4 text-primary" />Dnevne aktivnosti <span className="text-muted-foreground">{openTasks.length}</span></h2>
            <Link to="/zadaci" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Svi zadaci <ArrowUpRight className="h-3 w-3" /></Link>
          </div>
          {openTasks.length === 0 && <p className="py-8 text-sm text-muted-foreground">Nema otvorenih zadataka.</p>}
          <ul className="space-y-2">
            {openTasks.slice(0, 7).map((t) => (
              <li key={t.id} className="dashboard-row text-sm">
                <Checkbox aria-label={`Završi ${t.title}`} onCheckedChange={() => saveTask.mutate({ id: t.id, values: { done: true } })} />
                <span className="min-w-0 flex-1 break-words">{t.title}</span>
                {clientName(t.client_id) && <span className="text-xs text-muted-foreground">{clientName(t.client_id)}</span>}
                <span className={isOverdue(t.due_date) ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                  {fmtDate(t.due_date)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dashboard-section">
          <div className="mb-4 flex justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium"><Clapperboard className="h-4 w-4 text-success" />Kreative u produkciji <span className="text-muted-foreground">{inProd.length}</span></h2>
            <Link to="/kreative" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Sve kreative <ArrowUpRight className="h-3 w-3" /></Link>
          </div>
          {inProd.length === 0 && <p className="py-8 text-sm text-muted-foreground">Nema kreativa u izradi.</p>}
          <ul className="space-y-2">
            {inProd.slice(0, 7).map((c) => (
              <li key={c.id} className="dashboard-row justify-between text-sm">
                <span>{c.title}</span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs">{labelOf(CREATIVE_STATUSES, c.production_status)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dashboard-section lg:col-span-2">
          <div className="mb-4 flex justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium"><Megaphone className="h-4 w-4 text-warning" />Aktivne kampanje <span className="text-muted-foreground">{live.length}</span></h2>
            <Link to="/kampanje" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Sve kampanje <ArrowUpRight className="h-3 w-3" /></Link>
          </div>
          {live.length === 0 && <p className="py-8 text-sm text-muted-foreground">Nema aktivnih kampanja.</p>}
          <div className="grid gap-3 md:grid-cols-3">
            {live.slice(0, 6).map((c) => {
              const m = campaignMetrics(c);
              return (
                <div key={c.id} className="rounded-lg border bg-card p-4">
                  <div className="text-sm font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{clientName(c.client_id) ?? "—"}</div>
                  <div className="mt-3 flex gap-4 text-sm">
                    <span>{eur(c.spend)} · istorijski</span>
                    {c.objective === "sales" && m.roas != null && <span className="text-primary">{m.roas.toFixed(2)}x</span>}
                    {c.objective === "leads" && m.cpl != null && <span>CPL {eur(m.cpl)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...taskDialog} />
    </div>
  );
}
