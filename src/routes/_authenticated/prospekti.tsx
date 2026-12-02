import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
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

  const prospects = clients.filter((c) => c.stage === "prospect" && !c.archived);
  const contacted = clients.filter((c) => !c.archived && Number(c.followup_count) > 0 && c.stage !== "prospect");
  const replied = clients.filter((c) => !c.archived && ["call", "proposal", "active", "paused"].includes(c.stage) && Number(c.followup_count) > 0);
  const list = prospects
    .filter((c) => (!segment || c.segment === segment) && (!priority || String(c.priority ?? "") === priority))
    .filter((c) => !q || [c.name, c.product, c.angle, c.notes].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.name.localeCompare(b.name));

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
      <div className="mb-5 grid grid-cols-3 gap-4">
        <Stat label="Za kontaktiranje" value={prospects.length} />
        <Stat label="Kontaktirano" value={contacted.length} hint="poslata bar jedna poruka" />
        <Stat label="Odgovorili / u razgovoru" value={replied.length} hint={contacted.length ? `${Math.round((replied.length / contacted.length) * 100)}% od kontaktiranih` : undefined} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Pretraga prospekata" placeholder="Pretraži firmu, proizvod…" className="h-9 max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Segment" value={segment} onChange={(e) => setSegment(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi segmenti</option><option value="A">A — brend / niša</option><option value="B">B — webshop</option>
        </select>
        <select aria-label="Prioritet" value={priority} onChange={(e) => setPriority(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi prioriteti</option><option value="1">Prioritet 1</option><option value="2">Prioritet 2</option><option value="3">Prioritet 3</option>
        </select>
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
            ? <>Nema prospekata. Klikni <b>„Uvezi CSV“</b> i izaberi <code>prospekti-srbija-2026-12.csv</code> (Desktop/CRM/prospekti), ili dodaj firmu ručno.</>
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
                  {c.segment && <span className="text-xs text-muted-foreground">{SEGMENT_LABEL[c.segment] ?? c.segment}</span>}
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
