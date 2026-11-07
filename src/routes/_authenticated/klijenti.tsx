import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { DataTable } from "@/components/DataTable";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { isExistingClient } from "@/lib/agency";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { clientFields } from "@/lib/fields";
import { BUSINESS_TYPES, CLIENT_STAGES, eur, labelOf, useRows } from "@/lib/crm";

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
      <DataTable rows={data.filter((c) => c.archived === archived && (archived || isExistingClient(c.stage)) && `${c.name} ${c.contact_name ?? ""}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))} onEdit={dlg.edit} empty="Nema klijenata za ovaj prikaz." cols={[
        { label: "Klijent", cell: (c) => <Link to="/klijenti/$id" params={{ id: c.id }} onClick={(e) => e.stopPropagation()} className="font-medium hover:text-primary">{c.name}</Link> },
        { label: "Kontakt", cell: (c) => c.contact_name ?? "—" },
        { label: "Tip", cell: (c) => labelOf(BUSINESS_TYPES, c.business_type) },
        { label: "Status", cell: (c) => labelOf(CLIENT_STAGES, c.stage) },
        { label: "Retainer", right: true, cell: (c) => eur(c.monthly_fee) },
      ]} />
      <RecordDialog table="clients" title="klijent" fields={clientFields} {...dlg} />
    </div>
  );
}
