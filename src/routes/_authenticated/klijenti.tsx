import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { isExistingClient, clientPackage, monthlyVsl } from "@/lib/agency";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { clientFields } from "@/lib/fields";
import { BUSINESS_TYPES, CLIENT_STAGES, eur, labelOf, useRows, belgradeToday, isOverdue } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/klijenti")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Klijenti — AdDesk CRM" },
      { name: "description", content: "Aktivni i pauzirani klijenti agencije, kontakti i retaineri." },
      { property: "og:title", content: "Klijenti — AdDesk CRM" },
      { property: "og:description", content: "Aktivni i pauzirani klijenti agencije, kontakti i retaineri." },
    ],
  }),
  component: Clients,
});

function Clients() {
  const { data = [] } = useRows("clients");
  const { data: creatives = [] } = useRows("creatives");
  const { data: tasks = [] } = useRows("tasks");
  const month = belgradeToday().slice(0, 7);
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState("");
  const dlg = useDialog();
  return (
    <div>
      <PageHeader
        title="Klijenti"
        subtitle="Aktivni i pauzirani klijenti."
        action={
          <Button onClick={() => dlg.create({ stage: "active" })}>
            <Plus className="h-4 w-4" /> Novi klijent
          </Button>
        }
      />
      <Input aria-label="Pretraži klijente" placeholder="Pretraži klijente…" className="mb-4 max-w-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Button variant="ghost" className="mb-4" onClick={() => setArchived(!archived)}>{archived ? "Postojeći klijenti" : "Arhiva"}</Button>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.filter((c) => c.archived === archived && (archived || isExistingClient(c.stage)) && `${c.name} ${c.contact_name ?? ""}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((c) => {
          const pkg = clientPackage(c.monthly_fee);
          const q = monthlyVsl(creatives, c.id, month);
          const open = tasks.filter((t) => t.client_id === c.id && !t.done);
          const late = open.filter((t) => isOverdue(t.due_date)).length;
          const done = pkg.vsl > 0 && q.ready >= pkg.vsl;
          return (
            <div key={c.id} className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to="/klijenti/$id" params={{ id: c.id }} className="block truncate font-semibold hover:text-primary">{c.name}</Link>
                  <p className="text-xs text-muted-foreground">{labelOf(BUSINESS_TYPES, c.business_type)} · {labelOf(CLIENT_STAGES, c.stage)}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => dlg.edit(c)}>Izmeni</Button>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{pkg.label}</span>
                <span className="font-medium">{eur(c.monthly_fee)}</span>
              </div>
              {pkg.vsl > 0 && (
                <div className="mt-3">
                  <div className="flex justify-between text-xs"><span>VSL ovog meseca</span><span className={done ? "text-success" : "text-warning"}>{q.ready} / {pkg.vsl}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-secondary"><div className={`h-full rounded-full ${done ? "bg-success" : "bg-warning"}`} style={{ width: `${Math.min(100, (q.ready / pkg.vsl) * 100)}%` }} /></div>
                  {!done && <p className="mt-1 text-xs text-muted-foreground">Preostalo: {pkg.vsl - q.ready} VSL</p>}
                </div>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Otvoreni zadaci: {open.length}{late > 0 && <span className="text-destructive"> · kasni {late}</span>}{c.next_step ? ` · ${c.next_step}` : ""}</p>
            </div>
          );
        })}
      </div>
      <RecordDialog table="clients" title="klijent" fields={clientFields} {...dlg} />
    </div>
  );
}
