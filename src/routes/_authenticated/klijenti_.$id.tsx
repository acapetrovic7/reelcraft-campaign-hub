import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/PageHeader";
import { isExistingClient } from "@/lib/agency";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { campaignFields, clientFields, creativeFields, invoiceFields, taskFields } from "@/lib/fields";
import {
  BUSINESS_TYPES, CAMPAIGN_STATUSES, CLIENT_STAGES, CREATIVE_KINDS, CREATIVE_STATUSES, INVOICE_STATUSES,
  campaignMetrics, eur, fmtDate, labelOf, useRemove, useRows,
} from "@/lib/crm";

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
  const remove = useRemove("clients");
  const edit = useDialog();
  const cr = useDialog(), ca = useDialog(), inv = useDialog(), tk = useDialog();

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
          <Button
            variant="ghost"
            onClick={async () => {
              if (!confirm("Obrisati klijenta i sve njegove podatke?")) return;
              await remove.mutateAsync(client.id);
              navigate({ to: "/klijenti" });
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Retainer" value={eur(client.monthly_fee)} hint="mesečno" />
        <Stat label="Ukupna potrošnja" value={eur(spend)} />
        <Stat label="ROAS" value={spend > 0 ? (rev / spend).toFixed(2) + "x" : "—"} hint={eur(rev) + " prihoda"} />
        <Stat label="Leadovi" value={leads} hint={leads > 0 ? `CPL ${eur(spend / leads)}` : undefined} />
      </div>
      {client.notes && <p className="mt-6 whitespace-pre-wrap rounded-xl border bg-card p-5 text-sm">{client.notes}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Section title="Kreative" onAdd={() => cr.create({ client_id: id })}>
          {creatives.map((c) => (
            <RowItem key={c.id} onClick={() => cr.edit(c)} left={c.title} mid={labelOf(CREATIVE_KINDS, c.kind)} right={labelOf(CREATIVE_STATUSES, c.status)} />
          ))}
        </Section>
        <Section title="Kampanje" onAdd={() => ca.create({ client_id: id })}>
          {campaigns.map((c) => {
            const m = campaignMetrics(c);
            return <RowItem key={c.id} onClick={() => ca.edit(c)} left={c.name} mid={labelOf(CAMPAIGN_STATUSES, c.status)} right={m.roas != null ? `${m.roas.toFixed(2)}x` : eur(c.spend)} />;
          })}
        </Section>
        <Section title="Fakture" onAdd={() => inv.create({ client_id: id })}>
          {invoices.map((i) => (
            <RowItem key={i.id} onClick={() => inv.edit(i)} left={i.description} mid={labelOf(INVOICE_STATUSES, i.status)} right={eur(i.amount)} />
          ))}
        </Section>
        <Section title="Otvoreni zadaci" onAdd={() => tk.create({ client_id: id })}>
          {tasks.map((t) => (
            <RowItem key={t.id} onClick={() => tk.edit(t)} left={t.title} mid="" right={fmtDate(t.due_date)} />
          ))}
        </Section>
      </div>

      <RecordDialog table="clients" title="klijent" fields={clientFields} {...edit} />
      <RecordDialog table="creatives" title="kreativa" fields={creativeFields} {...cr} />
      <RecordDialog table="campaigns" title="kampanja" fields={campaignFields} {...ca} />
      <RecordDialog table="invoices" title="faktura" fields={invoiceFields} {...inv} />
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...tk} />
    </div>
  );
}

function Section({ title, onAdd, children }: { title: string; onAdd: () => void; children: React.ReactNode }) {
  return (
    <section className="dashboard-section">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button onClick={onAdd} className="text-sm text-primary">+ Dodaj</button>
      </div>
      <div className="divide-y">{children}</div>
    </section>
  );
}

function RowItem({ left, mid, right, onClick }: { left: string; mid: string; right: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 py-2 text-left text-sm hover:text-primary">
      <span className="flex-1">{left}</span>
      <span className="text-xs text-muted-foreground">{mid}</span>
      <span className="text-xs">{right}</span>
    </button>
  );
}
