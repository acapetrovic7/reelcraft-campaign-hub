import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Board } from "@/components/Board";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { clientFields } from "@/lib/fields";
import { BUSINESS_TYPES, CLIENT_STAGES, eur, fmtDate, isOverdue, labelOf, useRows, useSave } from "@/lib/crm";
import { isExistingClient } from "@/lib/agency";

export const Route = createFileRoute("/_authenticated/leadovi")({
  head: () => ({ meta: [{ title: "Leadovi — AdDesk CRM" }, { name: "description", content: "Prodajne prilike i faze od prvog kontakta do novog klijenta." }, { property: "og:title", content: "Leadovi — AdDesk CRM" }, { property: "og:description", content: "Prodajne prilike i faze od prvog kontakta do novog klijenta." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Leads,
});
function Leads() {
  const data = useRows("clients").data ?? [];
  const save = useSave("clients");
  const dlg = useDialog();
  return <div>
    <PageHeader title="Leadovi" subtitle="Prodajne prilike." action={<Button onClick={() => dlg.create({ stage: "lead" })}><Plus /> Novi lead</Button>} />
    <Board columns={CLIENT_STAGES} items={data.filter((c) => !c.archived && !isExistingClient(c.stage))} getColumn={(c) => c.stage} onMove={(c, stage) => save.mutate({ id: c.id, values: { stage } })} renderCard={(c) => <>
      <Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">{c.name}</Link>
      <div className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground"><span>{labelOf(BUSINESS_TYPES, c.business_type)}</span>{Number(c.monthly_fee) > 0 && <span>{eur(c.monthly_fee)}/mes</span>}</div>
      <p className={`mt-2 text-xs ${isOverdue(c.next_contact_date) ? "text-destructive" : "text-muted-foreground"}`}>{c.next_step}{c.next_contact_date && ` · ${fmtDate(c.next_contact_date)}`}{isOverdue(c.next_contact_date) && " · Kasni kontakt"}</p>
      <select aria-label={`Faza za ${c.name}`} className="mt-3 h-8 w-full rounded-md border border-input bg-background px-2 text-xs" value={c.stage} onChange={(e) => save.mutate({ id: c.id, values: { stage: e.target.value } })}>{CLIENT_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
    </>} />
    <RecordDialog table="clients" title="lead" fields={clientFields} {...dlg} />
  </div>;
}