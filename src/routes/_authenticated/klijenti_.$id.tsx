import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Pencil, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/PageHeader";
import { isExistingClient } from "@/lib/agency";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { campaignFields, clientFields, creativeFields, taskFields } from "@/lib/fields";
import { InvoiceBuilder } from "@/components/InvoiceBuilder";
import { ClientPortal } from "@/components/ClientPortal";
import {
  BUSINESS_TYPES, CAMPAIGN_STATUSES, CLIENT_STAGES, CREATIVE_KINDS, CREATIVE_STATUSES, INVOICE_STATUSES, PACKAGES, CHURN_REASONS, money,
  campaignMetrics, eur, fmtDate, labelOf, useSave, useRows, type Row,
} from "@/lib/crm";

import { Activities, DeliveryAndProfit, Onboarding } from "@/components/ClientOps";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated/klijenti_/$id")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Klijent — AdDesk CRM" },
      { name: "description", content: "Detalji klijenta: kreative, kampanje, fakture i zadaci." },
      { property: "og:title", content: "Klijent — AdDesk CRM" },
      { property: "og:description", content: "Detalji klijenta: kreative, kampanje, fakture i zadaci." },
    ],
  }),
  component: ClientDetail,
});

function ClientDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const client = (useRows("clients").data ?? []).find((c) => c.id === id);
  const creatives = (useRows("creatives").data ?? []).filter((c) => c.client_id === id);
  const campaigns = (useRows("campaigns").data ?? []).filter((c) => c.client_id === id);
  const invoices = (useRows("invoices").data ?? []).filter((c) => c.client_id === id);
  const tasks = (useRows("tasks").data ?? []).filter((c) => c.client_id === id && !c.done);
  const history = (useRows("client_stage_history").data ?? []).filter((h) => h.client_id === id);
  const save = useSave("clients");
  const edit = useDialog();
  const cr = useDialog(), ca = useDialog(), tk = useDialog();
  const [invOpen, setInvOpen] = useState(false);
  const [invEdit, setInvEdit] = useState<Row<"invoices"> | undefined>();

  if (!client) return <p className="text-muted-foreground">Učitavanje…</p>;
  const spend = campaigns.reduce((s, c) => s + Number(c.spend), 0);
  const rev = campaigns.reduce((s, c) => s + Number(c.revenue), 0);
  const leads = campaigns.reduce((s, c) => s + c.leads, 0);

  return (
    <div>
      <Link to={isExistingClient(client.stage) ? "/klijenti" : "/leadovi"} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {isExistingClient(client.stage) ? "Klijenti" : "Leadovi"}
      </Link>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{client.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {labelOf(BUSINESS_TYPES, client.business_type)} · {labelOf(CLIENT_STAGES, client.stage)}
            {client.contact_name && ` · ${client.contact_name}`}
            {client.email && ` · ${client.email}`}
            {client.phone && ` · ${client.phone}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => edit.edit(client)}><Pencil className="h-4 w-4" /> Izmeni</Button>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Dodatne radnje"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={async () => { await save.mutateAsync({ id: client.id, values: { archived: !client.archived } }); navigate({ to: "/klijenti" }); }}>{client.archived ? "Vrati iz arhive" : "Arhiviraj klijenta"}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Retainer" value={eur(client.monthly_fee)} hint="mesečno" />
        <Stat label="Istorijska potrošnja" value={eur(spend)} />
        <Stat label="Istorijski ROAS" value={spend > 0 ? (rev / spend).toFixed(2) + "x" : "—"} hint={eur(rev) + " prihoda"} />
        <Stat label="Istorijski leadovi" value={leads} hint={leads > 0 ? `CPL ${eur(spend / leads)}` : undefined} />
      </div>
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">{[["Cilj saradnje",client.collaboration_goal],["Primarni KPI",`${client.primary_kpi || "—"} · ${client.kpi_target ?? "—"}`],["Oglasni budžet",eur(client.ad_budget)],["Odgovorna osoba",client.responsible_person],["Obim isporuke",client.delivery_scope],["Sledeći korak",client.next_step],["Sledeći kontakt",fmtDate(client.next_contact_date)],["Poslednji kontakt",fmtDate(client.last_contact_date)],["Paket",labelOf(PACKAGES, client.package)],["Saradnja od",fmtDate(client.contract_start)],["Ugovor do",client.contract_end ? `${fmtDate(client.contract_end)} · otkazni rok ${client.notice_days} d` : "—"],["Zadovoljstvo",client.satisfaction ? `${client.satisfaction}/10` : "—"],["Razlog gubitka",client.lost_reason],["Razlog odlaska",client.churn_reason ? labelOf(CHURN_REASONS, client.churn_reason) : ""],["Otišao",client.churned_at ? fmtDate(client.churned_at) : ""]].map(([label,value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words">{value || "—"}</dd></div>)}</dl>
      {client.resources_link && <a className="mt-4 inline-block text-sm text-primary" href={client.resources_link} target="_blank" rel="noreferrer">Zajednički resursi</a>}
      {client.archived && <p className="mt-4 text-warning">Arhiviran klijent</p>}
      {client.notes && <p className="mt-6 whitespace-pre-wrap rounded-xl border bg-card p-5 text-sm">{client.notes}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <DeliveryAndProfit client={client} />
        <Activities client={client} />
        <Onboarding client={client} />
        <Section title="Kreative" onAdd={() => cr.create({ client_id: id })}>
          {creatives.map((c) => (
            <RowItem key={c.id} onClick={() => cr.edit(c)} left={c.title} mid={labelOf(CREATIVE_KINDS, c.kind)} right={labelOf(CREATIVE_STATUSES, c.production_status)} />
          ))}
        </Section>
        <Section title="Kampanje" onAdd={() => ca.create({ client_id: id })}>
          {campaigns.map((c) => {
            const m = campaignMetrics(c);
            return <RowItem key={c.id} onClick={() => ca.edit(c)} left={c.name} mid={labelOf(CAMPAIGN_STATUSES, c.status)} right={m.roas != null ? `${m.roas.toFixed(2)}x` : eur(c.spend)} />;
          })}
        </Section>
        <Section title="Fakture" onAdd={() => { setInvEdit(undefined); setInvOpen(true); }}>
          {invoices.map((i) => (
            <RowItem key={i.id} onClick={() => { setInvEdit(i); setInvOpen(true); }} left={`${i.invoice_number ? i.invoice_number + " · " : ""}${i.description}`} mid={labelOf(INVOICE_STATUSES, i.status)} right={money(i.amount, i.currency)} />
          ))}
        </Section>
        <Section title="Otvoreni zadaci" onAdd={() => tk.create({ client_id: id })}>
          {tasks.map((t) => (
            <RowItem key={t.id} onClick={() => tk.edit(t)} left={t.title} mid="" right={fmtDate(t.due_date)} />
          ))}
        </Section>
      </div>

      {isExistingClient(client.stage) && <ClientPortal client={client} />}

      {history.length > 0 && (
        <section className="dashboard-section mt-6">
          <h2 className="mb-3 font-semibold">Istorija faza</h2>
          <ol className="space-y-1 text-sm">{history.map((h) => (
            <li key={h.id} className="flex flex-wrap gap-2"><span className="text-muted-foreground">{new Date(h.changed_at).toLocaleDateString("sr-RS")}</span>
              <span>{h.from_stage ? `${labelOf(CLIENT_STAGES, h.from_stage)} → ` : ""}{labelOf(CLIENT_STAGES, h.to_stage)}{h.archived ? " (arhiviran)" : ""}</span>
              <span className="text-muted-foreground">{eur(h.monthly_fee)}</span></li>))}</ol>
        </section>
      )}

      <RecordDialog table="clients" title="klijent" fields={clientFields} {...edit} />
      <RecordDialog table="creatives" title="kreativa" fields={creativeFields} {...cr} />
      <RecordDialog table="campaigns" title="kampanja" fields={campaignFields} {...ca} />
      <InvoiceBuilder open={invOpen} onOpenChange={setInvOpen} invoice={invEdit} defaultClientId={id} />
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...tk} />
    </div>
  );
}

function Section({ title, onAdd, children }: { title: string; onAdd: () => void; children: React.ReactNode }) {
  return (
    <section className="dashboard-section">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" onClick={onAdd}>+ Dodaj</Button>
      </div>
      <div className="divide-y">{children}</div>
    </section>
  );
}

function RowItem({ left, mid, right, onClick }: { left: string; mid: string; right: string; onClick: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick} className="h-auto w-full flex-wrap justify-start gap-3 whitespace-normal py-2 text-left text-sm">
      <span className="flex-1">{left}</span>
      <span className="text-xs text-muted-foreground">{mid}</span>
      <span className="text-xs">{right}</span>
    </Button>
  );
}
