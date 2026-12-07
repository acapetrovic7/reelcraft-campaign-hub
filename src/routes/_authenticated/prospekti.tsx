import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Link2, Loader2, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Stat } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { MessageDialog, ProspectLinks, loadFirstTemplate, saveFirstTemplate } from "@/components/Outreach";
import { supabase } from "@/integrations/supabase/client";
import { prospectFields } from "@/lib/fields";
import { useRemove, useRows, type Row } from "@/lib/crm";
import { DEFAULT_FIRST_MESSAGE, prospectsFromCsv } from "@/lib/content";
import { findDuplicate, type ProspectDraft } from "@/lib/prospect-link";
import { ADDED_OPTIONS, CONTACT_OPTIONS, SORT_OPTIONS, addedLabel, daysSince, filterProspects, type ProspectSort } from "@/lib/prospect-filters";

export const Route = createFileRoute("/_authenticated/prospekti")({
  head: () => ({ meta: [{ title: "Prospekti — AdDesk CRM" }, { name: "description", content: "Firme za kontaktiranje: uvoz liste, poruke i praćenje." }] }),
  component: Prospects,
});

const SEGMENT_LABEL: Record<string, string> = { A: "Brend / niša", B: "Webshop (više proizvoda)" };

function Prospects() {
  const clients = useRows("clients").data ?? [];
  const qc = useQueryClient();
  const remove = useRemove("clients");
  const dlg = useDialog();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msgFor, setMsgFor] = useState<Row<"clients"> | undefined>();
  const [q, setQ] = useState("");
  const [segment, setSegment] = useState("");
  const [priority, setPriority] = useState("");
  const [showTemplate, setShowTemplate] = useState(false);
  const [template, setTemplate] = useState(loadFirstTemplate);
  const [importing, setImporting] = useState(false);
  const [added, setAdded] = useState("");
  const [contact, setContact] = useState("");
  const [sort, setSort] = useState<ProspectSort>("newest");
  const [link, setLink] = useState("");
  const [reading, setReading] = useState(false);
  const now = new Date();

  const prospects = clients.filter((c) => c.stage === "prospect" && !c.archived);
  const contacted = clients.filter((c) => !c.archived && Number(c.followup_count) > 0 && c.stage !== "prospect");
  const replied = clients.filter((c) => !c.archived && ["call", "proposal", "active", "paused"].includes(c.stage) && Number(c.followup_count) > 0);
  const list = filterProspects(prospects, { q, segment, priority, added, contact, sort }, now);
  const filtered = !!(q || segment || priority || added || contact);
  const sel = "h-9 rounded-md border border-input bg-background px-3 text-sm";

  const fromLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link.trim()) return;
    setReading(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/prospect/link", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ url: link }),
      });
      const body = (await res.json().catch(() => ({}))) as { draft?: ProspectDraft; read?: boolean; error?: string };
      if (!res.ok || !body.draft) { toast.error(body.error ?? "Link nije mogao da se pročita."); return; }
      const draft = body.draft;
      const dup = findDuplicate(draft, clients);
      if (dup) {
        toast.info(`„${dup.name}“ već postoji u CRM-u${dup.stage === "prospect" ? " kao prospekt" : ""}.`, { action: { label: "Otvori", onClick: () => dlg.edit(dup) } });
        return;
      }
      // Prospekt se pravi odmah; dopuna je opciona (dugme „Dopuni“ ili olovka u listi).
      const values = { ...draft, stage: "prospect", priority: 2, segment: "A", business_type: "ecommerce" };
      let { data: row, error } = await supabase.from("clients").insert(values).select().single();
      if (error && /facebook|ads_active|schema cache/i.test(error.message)) {
        // Baza još nema novu kolonu (migracija 0010 nije primenjena): FB link čuvamo u beleškama.
        const { facebook, ...rest } = values;
        const notes = [rest.notes, facebook ? `Facebook: ${facebook}` : null].filter(Boolean).join("\n") || null;
        ({ data: row, error } = await supabase.from("clients").insert({ ...rest, notes }).select().single());
      }
      if (error || !row) { toast.error(error?.message ?? "Prospekt nije sačuvan."); return; }
      setLink("");
      qc.invalidateQueries({ queryKey: ["clients"] });
      const saved = row as Row<"clients">;
      const filledCount = [draft.product, draft.instagram, draft.facebook, draft.website, draft.email, draft.phone].filter(Boolean).length;
      toast.success(`Prospekt „${saved.name}“ je napravljen${body.read && filledCount > 1 ? "" : ". Facebook nije dao više podataka, pa sam ime uzeo iz linka"}.`, { action: { label: "Dopuni", onClick: () => dlg.edit(saved) }, duration: 8000 });
    } catch {
      toast.error("Nema veze sa serverom.");
    } finally {
      setReading(false);
    }
  };

  const importCsv = async (file: File) => {
    setImporting(true);
    try {
      const rows = prospectsFromCsv(await file.text());
      if (!rows.length) { toast.error("U fajlu nisam našao kolonu „Firma“ ni jedan red."); return; }
      const existing = new Set(clients.map((c) => c.name.trim().toLowerCase()));
      const fresh = rows.filter((r) => !existing.has(r.name.toLowerCase()));
      if (!fresh.length) { toast.info("Sve firme iz fajla već postoje u CRM-u."); return; }
      const { error } = await supabase.from("clients").insert(fresh.map((r) => ({
        ...r, stage: "prospect", business_type: "ecommerce", source: "Meta Ad Library",
      })));
      if (error) { toast.error(error.message); return; }
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success(`Uvezeno prospekata: ${fresh.length}${rows.length > fresh.length ? ` (preskočeno duplikata: ${rows.length - fresh.length})` : ""}`);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <PageHeader
        title="Prospekti"
        subtitle="Firme koje još nisi kontaktirao. Klikni „Poruka“: pripremi tekst, otvori DM, pošalji, pa „Poslato“. Firma tada prelazi u Leadove i CRM zakazuje follow-up."
        action={<div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
          <Button variant="secondary" disabled={importing} onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Uvezi CSV</Button>
          <Button onClick={() => dlg.create({ stage: "prospect", business_type: "ecommerce", priority: 2 })}><Plus className="h-4 w-4" /> Prospekt</Button>
        </div>}
      />
      <form onSubmit={fromLink} className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
        <Link2 className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
        <Input aria-label="Link za novi prospekt" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Nalepi link Facebook stranice, Instagrama ili sajta: prospekt se pravi odmah" className="h-9 min-w-[16rem] flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0" />
        <Button type="submit" size="sm" disabled={reading || !link.trim()}>{reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{reading ? "Pravim…" : "Napravi prospekt"}</Button>
      </form>

      <div className="mb-5 grid grid-cols-3 gap-4">
        <Stat label="Za kontaktiranje" value={prospects.length} />
        <Stat label="Kontaktirano" value={contacted.length} hint="poslata bar jedna poruka" />
        <Stat label="Odgovorili / u razgovoru" value={replied.length} hint={contacted.length ? `${Math.round((replied.length / contacted.length) * 100)}% od kontaktiranih` : undefined} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Pretraga prospekata" placeholder="Pretraži firmu, proizvod…" className="h-9 max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Segment" value={segment} onChange={(e) => setSegment(e.target.value)} className={sel}>
          <option value="">Svi segmenti</option><option value="A">A — brend / niša</option><option value="B">B — webshop</option>
        </select>
        <select aria-label="Prioritet" value={priority} onChange={(e) => setPriority(e.target.value)} className={sel}>
          <option value="">Svi prioriteti</option><option value="1">Prioritet 1</option><option value="2">Prioritet 2</option><option value="3">Prioritet 3</option>
        </select>
        <select aria-label="Dodato" value={added} onChange={(e) => setAdded(e.target.value)} className={sel}>{ADDED_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <select aria-label="Kontakt" value={contact} onChange={(e) => setContact(e.target.value)} className={sel}>{CONTACT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <select aria-label="Sortiranje" value={sort} onChange={(e) => setSort(e.target.value as ProspectSort)} className={sel}>{SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>Sortiraj: {o.label}</option>)}</select>
        {filtered && <Button size="sm" variant="ghost" onClick={() => { setQ(""); setSegment(""); setPriority(""); setAdded(""); setContact(""); }}>Poništi filtere</Button>}
        <span className="text-xs text-muted-foreground">{list.length} od {prospects.length}</span>
        <Button size="sm" variant="ghost" onClick={() => setShowTemplate(!showTemplate)}><MessageSquareText className="h-4 w-4" /> Šablon prve poruke</Button>
      </div>

      {showTemplate && (
        <div className="dashboard-section mb-4 space-y-2">
          <p className="text-xs text-muted-foreground">Zamene: <b>{"{proizvod}"}</b>, <b>{"{firma}"}</b>, <b>{"{ime}"}</b>. Delove u [zagradama] popunjavaš ručno za svaku firmu. Šablon se čuva u ovom browseru.</p>
          <Textarea rows={6} value={template} onChange={(e) => setTemplate(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => { saveFirstTemplate(template); toast.success("Šablon sačuvan"); }}>Sačuvaj šablon</Button>
            <Button size="sm" variant="ghost" onClick={() => setTemplate(DEFAULT_FIRST_MESSAGE)}>Vrati podrazumevani</Button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          {prospects.length === 0
            ? <>Nema prospekata. Nalepi link firme gore, klikni <b>„Uvezi CSV“</b> i izaberi <code>prospekti-srbija-2026-12.csv</code> (Desktop/CRM/prospekti), ili dodaj firmu ručno.</>
            : "Nema prospekata za izabrane filtere."}
        </div>
      ) : (
        <ul className="space-y-2">{list.map((c) => (
          <li key={c.id} className="rounded-lg border bg-card p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  {c.priority != null && <span className={`rounded-full px-2 py-0.5 text-xs ${c.priority === 1 ? "bg-primary/10 text-primary" : "bg-secondary"}`}>P{c.priority}</span>}
                  {daysSince(c.created_at, now) < 3 && <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs text-success">Novo</span>}
                  {c.ads_active != null && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs tabular-nums">{c.ads_active} {c.ads_active === 1 ? "oglas" : "oglasa"}</span>}
                  {c.segment && <span className="text-xs text-muted-foreground">{SEGMENT_LABEL[c.segment] ?? c.segment}</span>}
                  <span className="text-xs text-muted-foreground">· {addedLabel(c.created_at, now)}{c.source ? ` · ${c.source}` : ""}</span>
                </div>
                {c.product && <p className="mt-1 text-xs">{c.product}</p>}
                {c.angle && <p className="mt-1 text-xs text-muted-foreground">Ugao: {c.angle}</p>}
                <div className="mt-2"><ProspectLinks c={c} /></div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button size="sm" onClick={() => setMsgFor(c)}><MessageSquareText className="h-4 w-4" /> Poruka</Button>
                <Button size="icon" variant="ghost" aria-label={`Izmeni ${c.name}`} onClick={() => dlg.edit(c)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={`Obriši ${c.name}`} onClick={() => { if (confirm(`Obrisati prospekt „${c.name}“?`)) remove.mutate(c.id); }}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          </li>))}</ul>
      )}
      <MessageDialog lead={msgFor} open={!!msgFor} onOpenChange={(o) => !o && setMsgFor(undefined)} />
      <RecordDialog table="clients" title="prospekt" fields={prospectFields} fixed={{ stage: "prospect" }} {...dlg} />
    </div>
  );
}
