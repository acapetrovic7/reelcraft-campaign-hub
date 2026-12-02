import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageSquareText } from "lucide-react";
import { MessageDialog } from "@/components/Outreach";
import { PhoneOutgoing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CLIENT_STAGES, belgradeToday, fmtDate, labelOf, useRows, useSave, type Row } from "@/lib/crm";
import { CONTACT_CHANNELS, activityKindFor, followupUpdate, isOpenLead, leadsToContact } from "@/lib/content";

/** „Javio sam se“: broji follow-up, beleži aktivnost i zakazuje sledeći kontakt. */
export function FollowupButton({ lead, compact = false }: { lead: Row<"clients">; compact?: boolean }) {
  const saveClient = useSave("clients");
  const saveActivity = useSave("client_activities");
  const busy = saveClient.isPending || saveActivity.isPending;
  const run = async () => {
    const today = belgradeToday();
    const values = followupUpdate(lead, today);
    try {
      await saveClient.mutateAsync({ id: lead.id, values });
      await saveActivity.mutateAsync({ values: {
        client_id: lead.id, activity_date: today, kind: activityKindFor(lead.contact_channel),
        summary: `Follow-up #${values.followup_count}${lead.contact_channel ? ` · ${labelOf(CONTACT_CHANNELS, lead.contact_channel)}` : ""}`,
        next_step: lead.next_step, next_contact_date: values.next_contact_date,
      } });
      toast.success(`Zabeleženo. Sledeći kontakt: ${fmtDate(values.next_contact_date)}`);
    } catch { /* greška je već prikazana */ }
  };
  return (
    <Button size="sm" variant="secondary" disabled={busy} className={compact ? "h-7 px-2 text-xs" : ""} onClick={(e) => { e.stopPropagation(); run(); }}>
      <PhoneOutgoing className="h-3.5 w-3.5" /> Javio sam se
    </Button>
  );
}

/** Pregled: koga danas treba kontaktirati. */
export function TodayContacts() {
  const clients = useRows("clients").data ?? [];
  const today = belgradeToday();
  const due = leadsToContact(clients, today);
  const noDate = clients.filter((c) => isOpenLead(c) && !c.next_contact_date);
  const [msgFor, setMsgFor] = useState<Row<"clients"> | undefined>();
  return (
    <section className="dashboard-section mb-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Koga danas da kontaktiram <span className="text-muted-foreground">{due.length}</span></h2>
        <Link to="/leadovi" className="text-xs text-muted-foreground hover:text-foreground">Svi leadovi</Link>
      </div>
      {due.length === 0 ? (
        <p className="text-sm text-muted-foreground">Danas nema zakazanih javljanja. {noDate.length > 0 ? `${noDate.length} leadova nema datum sledećeg kontakta — dodaj ga na Leadovima.` : "Dodaj nove leadove da bi lista radila."}</p>
      ) : (
        <ul className="space-y-2">{due.map((c) => (
          <li key={c.id} className="dashboard-row flex-wrap text-sm">
            <Link to="/klijenti/$id" params={{ id: c.id }} className="min-w-32 flex-1 font-medium hover:text-primary">{c.name}</Link>
            <span className="text-xs text-muted-foreground">{labelOf(CLIENT_STAGES, c.stage)} · {c.contact_channel ? labelOf(CONTACT_CHANNELS, c.contact_channel) : "kanal?"} · javljanja: {c.followup_count}</span>
            <span className="text-xs">{c.next_step || "—"}</span>
            <span className={c.next_contact_date! < today ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{c.next_contact_date! < today ? `kasni od ${fmtDate(c.next_contact_date)}` : "danas"}</span>
            <Button size="sm" className="h-7 px-2 text-xs" onClick={() => setMsgFor(c)}><MessageSquareText className="h-3.5 w-3.5" /> Poruka</Button>
            <FollowupButton lead={c} compact />
          </li>))}</ul>
      )}
      <MessageDialog lead={msgFor} open={!!msgFor} onOpenChange={(o) => !o && setMsgFor(undefined)} />
    </section>
  );
}
