import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Facebook, Instagram, Mail, Megaphone } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { belgradeToday, fmtDate, labelOf, useSave, type Row } from "@/lib/crm";
import {
  CONTACT_CHANNELS, DEFAULT_FIRST_MESSAGE, activityKindFor, adLibraryUrl, fillMessage, followupMessage, followupUpdate,
  instagramDmUrl, instagramHandle, mailtoUrl, unfilledParts, websiteUrl,
} from "@/lib/content";

const TEMPLATE_KEY = "addesk.firstMessageTemplate";
export const loadFirstTemplate = () => (typeof localStorage !== "undefined" && localStorage.getItem(TEMPLATE_KEY)) || DEFAULT_FIRST_MESSAGE;
export const saveFirstTemplate = (t: string) => localStorage.setItem(TEMPLATE_KEY, t);

/** Brzi linkovi za firmu: njeni oglasi, sajt, Instagram. */
export function ProspectLinks({ c }: { c: Pick<Row<"clients">, "name" | "website" | "instagram"> & { facebook?: string | null } }) {
  const site = websiteUrl(c.website);
  const fb = websiteUrl(c.facebook);
  const pageId = /facebook\.com\/(?:profile\.php\?id=)?(\d{6,})/.exec(fb)?.[1];
  const ads = pageId ? `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=RS&view_all_page_id=${pageId}` : adLibraryUrl(c.name);
  const ig = instagramHandle(c.instagram);
  const cls = "inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary";
  return (
    <span className="flex flex-wrap gap-3">
      <a className={cls} href={ads} target="_blank" rel="noreferrer"><Megaphone className="h-3 w-3" /> Oglasi</a>
      {fb && <a className={cls} href={fb} target="_blank" rel="noreferrer"><Facebook className="h-3 w-3" /> Facebook</a>}
      {site && <a className={cls} href={site} target="_blank" rel="noreferrer"><ExternalLink className="h-3 w-3" /> Sajt</a>}
      <a className={cls} href={ig ? `https://www.instagram.com/${ig}/` : instagramDmUrl(null, c.name)} target="_blank" rel="noreferrer"><Instagram className="h-3 w-3" /> {ig ? `@${ig}` : "Nađi na IG"}</a>
    </span>
  );
}

/**
 * Pripremi poruku, otvori kanal (Instagram DM / mejl), pa klikni „Poslato“:
 * CRM upiše kontakt, aktivnost i zakaže sledeće javljanje.
 */
export function MessageDialog({ lead, open, onOpenChange }: { lead: Row<"clients"> | undefined; open: boolean; onOpenChange: (o: boolean) => void }) {
  const saveClient = useSave("clients");
  const saveActivity = useSave("client_activities");
  const [text, setText] = useState("");
  const [channel, setChannel] = useState("instagram");
  const [instagram, setInstagram] = useState("");
  const first = !lead || Number(lead.followup_count) === 0;

  useEffect(() => {
    if (!open || !lead) return;
    setText(first ? fillMessage(loadFirstTemplate(), lead) : followupMessage(Number(lead.followup_count), lead));
    setChannel(lead.contact_channel || (lead.email && !lead.instagram ? "email" : "instagram"));
    setInstagram(lead.instagram ?? "");
  }, [open, lead, first]);

  if (!lead) return null;
  const missing = unfilledParts(text);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast.success("Poruka kopirana — nalepi je u DM"); } catch { toast.error("Kopiranje nije uspelo"); }
  };
  const openDm = async () => { await copy(); window.open(instagramDmUrl(instagram, lead.name), "_blank", "noreferrer"); };
  const sent = async () => {
    const today = belgradeToday();
    const values = followupUpdate(lead, today);
    try {
      await saveClient.mutateAsync({ id: lead.id, values: { ...values, contact_channel: channel, instagram: instagram.trim() || null } });
      await saveActivity.mutateAsync({ values: {
        client_id: lead.id, activity_date: today, kind: activityKindFor(channel),
        summary: `${first ? "Prva poruka" : `Follow-up #${values.followup_count}`} (${labelOf(CONTACT_CHANNELS, channel)}): ${text}`,
        next_step: first ? "Follow-up ako ne odgovori" : lead.next_step, next_contact_date: values.next_contact_date,
      } });
      toast.success(`Zabeleženo. Sledeće javljanje: ${fmtDate(values.next_contact_date)}`);
      onOpenChange(false);
    } catch { /* greška je već prikazana */ }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle className="font-display">{first ? "Prva poruka" : `Follow-up #${Number(lead.followup_count) + 1}`}: {lead.name}</DialogTitle></DialogHeader>
        <div className="space-y-4 text-sm">
          <ProspectLinks c={lead} />
          {(lead.product || lead.angle) && (
            <div className="rounded-md bg-secondary/60 p-3 text-xs">
              {lead.product && <div><span className="text-muted-foreground">Reklamiraju:</span> {lead.product}</div>}
              {lead.angle && <div className="mt-1"><span className="text-muted-foreground">Ugao:</span> {lead.angle}</div>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="m-channel">Kanal</Label>
              <select id="m-channel" value={channel} onChange={(e) => setChannel(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                {CONTACT_CHANNELS.filter((c) => c.value).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select></div>
            <div className="space-y-1.5"><Label htmlFor="m-ig">Instagram nalog</Label>
              <input id="m-ig" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@nalog" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" /></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-text">Poruka</Label>
            <Textarea id="m-text" rows={7} value={text} onChange={(e) => setText(e.target.value)} />
            {missing.length > 0
              ? <p className="text-xs text-warning">Popuni pre slanja: {missing.join(", ")}. Lične poruke dobijaju mnogo više odgovora.</p>
              : <p className="text-xs text-success">Poruka je spremna.</p>}
          </div>
          <p className="text-xs text-muted-foreground">1. Kopiraj ili otvori DM → 2. nalepi i pošalji u Instagramu/mejlu → 3. ovde klikni „Poslato“ (CRM zakazuje sledeće javljanje).</p>
        </div>
        <DialogFooter className="flex-wrap gap-2">
          <Button variant="ghost" onClick={copy}><Copy className="h-4 w-4" /> Kopiraj</Button>
          {channel === "instagram" && <Button variant="secondary" onClick={openDm}><Instagram className="h-4 w-4" /> {instagramHandle(instagram) ? "Kopiraj i otvori DM" : "Kopiraj i nađi na IG"}</Button>}
          {channel === "email" && lead.email && <Button variant="secondary" asChild><a href={mailtoUrl(lead.email, `3 nova hooka za ${lead.product || lead.name}`, text)}><Mail className="h-4 w-4" /> Otvori mejl</a></Button>}
          <Button onClick={sent} disabled={saveClient.isPending || saveActivity.isPending}><Check className="h-4 w-4" /> Poslato</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
