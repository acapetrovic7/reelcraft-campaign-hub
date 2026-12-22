import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Board } from "@/components/Board";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { clientFields } from "@/lib/fields";
import { BUSINESS_TYPES, CLIENT_STAGES, eur, fmtDate, isOverdue, labelOf, useRows, useSave } from "@/lib/crm";
import { isExistingClient } from "@/lib/agency";
import { CONTACT_CHANNELS } from "@/lib/content";
import { FollowupButton } from "@/components/Followup";
import { STATUS_LABEL, type PipelineStatus } from "@/lib/mail-pipeline";

export const Route = createFileRoute("/_authenticated/leadovi")({
  head: () => ({ meta: [{ title: "Leadovi — AdDesk CRM" }, { name: "description", content: "Prodajne prilike i faze od prvog kontakta do novog klijenta." }, { property: "og:title", content: "Leadovi — AdDesk CRM" }, { property: "og:description", content: "Prodajne prilike i faze od prvog kontakta do novog klijenta." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Leads,
});
function Leads() {
  const data = useRows("clients").data ?? [];
  const save = useSave("clients");
  const dlg = useDialog();
  const mail = new Map((useRows("email_pipeline").data ?? []).filter((e) => e.client_id).map((e) => [e.client_id!, e]));
  return <div>
    <PageHeader title="Leadovi" subtitle="Prodajne prilike. „Javio sam se“ beleži kontakt i sam zakazuje sledeći (3 → 4 → 7 dana)." action={<Button onClick={() => dlg.create({ stage: "lead" })}><Plus /> Novi lead</Button>} />
    <Board columns={CLIENT_STAGES.filter((s) => s.value !== "prospect")} items={data.filter((c) => !c.archived && !isExistingClient(c.stage) && c.stage !== "prospect")} getColumn={(c) => c.stage} onMove={(c, stage) => save.mutate({ id: c.id, values: { stage } })} renderCard={(c) => <>
      <Link to="/klijenti/$id" params={{ id: c.id }} className="font-medium hover:text-primary">{c.name}</Link>
      {mail.get(c.id) && <Link to="/pipeline" className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] ${["hot", "form"].includes(mail.get(c.id)!.status) ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground"}`}>✉ {STATUS_LABEL[mail.get(c.id)!.status as PipelineStatus] ?? mail.get(c.id)!.status}</Link>}
      <div className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground"><span>{labelOf(BUSINESS_TYPES, c.business_type)}</span>{Number(c.monthly_fee) > 0 && <span>{eur(c.monthly_fee)}/mes</span>}</div>
      <p className={`mt-2 text-xs ${isOverdue(c.next_contact_date) ? "text-destructive" : "text-muted-foreground"}`}>{c.next_step}{c.next_contact_date && ` · ${fmtDate(c.next_contact_date)}`}{isOverdue(c.next_contact_date) && " · Kasni kontakt"}</p>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{c.contact_channel ? labelOf(CONTACT_CHANNELS, c.contact_channel) : "Kanal?"} · javljanja: {c.followup_count}</span>{c.stage !== "lost" && <FollowupButton lead={c} compact />}</div>
      <select aria-label={`Faza za ${c.name}`} className="mt-3 h-8 w-full rounded-md border border-input bg-background px-2 text-xs" value={c.stage} onChange={(e) => save.mutate({ id: c.id, values: { stage: e.target.value } })}>{CLIENT_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
    </>} />
    <RecordDialog table="clients" title="lead" fields={clientFields} {...dlg} />
  </div>;
}