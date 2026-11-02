import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Board } from "@/components/Board";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { clientFields } from "@/lib/fields";
import { BUSINESS_TYPES, CLIENT_STAGES, eur, labelOf, useRows, useSave } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/klijenti")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Klijenti — AdDesk CRM" },
      { name: "description", content: "Prodajni pipeline i lista klijenata agencije." },
      { property: "og:title", content: "Klijenti — AdDesk CRM" },
      { property: "og:description", content: "Prodajni pipeline i lista klijenata agencije." },
    ],
  }),
  component: Clients,
});

function Clients() {
  const { data = [] } = useRows("clients");
  const save = useSave("clients");
  const dlg = useDialog();
  return (
    <div>
      <PageHeader
        title="Klijenti"
        subtitle="Klijenti i prodajne prilike."
        action={
          <Button onClick={() => dlg.create()}>
            <Plus className="h-4 w-4" /> Novi klijent
          </Button>
        }
      />
      <Board
        columns={CLIENT_STAGES}
        items={data}
        getColumn={(c) => c.stage}
        onMove={(c, stage) => save.mutate({ id: c.id, values: { stage } })}
        renderCard={(c) => (
          <>
            <Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">
              {c.name}
            </Link>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{labelOf(BUSINESS_TYPES, c.business_type)}</span>
              {Number(c.monthly_fee) > 0 && <span>{eur(c.monthly_fee)}/mes</span>}
            </div>
          </>
        )}
      />
      <RecordDialog table="clients" title="klijent" fields={clientFields} {...dlg} />
    </div>
  );
}
