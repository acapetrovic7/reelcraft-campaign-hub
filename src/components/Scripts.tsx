import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, FileText, Plus, Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CREATIVE_KINDS, CREATIVE_STATUSES, HOOK_TYPES, labelOf, useRows, useSave, type Row } from "@/lib/crm";
import { VSL_SKELETON, fullScript, scriptSeconds, wordCount } from "@/lib/content";

type Creative = Row<"creatives">;
type Draft = { title: string; kind: string; hook_type: string; hook: string; script: string; cta: string };
const toDraft = (c?: Partial<Creative>): Draft => ({
  title: c?.title ?? "", kind: c?.kind ?? "vsl", hook_type: c?.hook_type ?? "", hook: c?.hook ?? "", script: c?.script ?? "", cta: c?.cta ?? "",
});

const copy = async (text: string) => {
  try { await navigator.clipboard.writeText(text); toast.success("Skripta kopirana"); } catch { toast.error("Kopiranje nije uspelo"); }
};

/** Editor skripte: hook, telo i CTA, sa brojem reči i procenom trajanja. */
export function ScriptDialog({ open, onOpenChange, creative, asTemplate }: { open: boolean; onOpenChange: (o: boolean) => void; creative?: Creative | undefined; asTemplate?: boolean | undefined }) {
  const save = useSave("creatives");
  const [d, setD] = useState<Draft>(toDraft());
  useEffect(() => { if (open) setD(toDraft(creative)); }, [open, creative]);
  const set = (k: keyof Draft, v: string) => setD((s) => ({ ...s, [k]: v }));
  const secs = scriptSeconds(d.hook, d.script, d.cta);
  const isTemplate = asTemplate || creative?.is_template;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) { toast.error("Unesi naziv."); return; }
    const values: Record<string, unknown> = { title: d.title.trim(), kind: d.kind, hook_type: d.hook_type || null, hook: d.hook || null, script: d.script || null, cta: d.cta || null };
    if (!creative) Object.assign(values, { is_template: !!isTemplate, production_status: isTemplate ? "ready" : "script", status: isTemplate ? "ready" : "script" });
    try { await save.mutateAsync({ id: creative?.id, values }); } catch { return; }
    toast.success("Skripta sačuvana");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle className="font-display">{isTemplate ? "Šablon skripte" : "Skripta"}{creative ? `: ${creative.title}` : ""}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5"><Label htmlFor="s-title">Naziv</Label><Input id="s-title" value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="npr. VSL — problem/rešenje za skincare" /></div>
          <div className="space-y-1.5"><Label htmlFor="s-kind">Format</Label>
            <select id="s-kind" value={d.kind} onChange={(e) => set("kind", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">{CREATIVE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor="s-hooktype">Tip hooka</Label>
            <select id="s-hooktype" value={d.hook_type} onChange={(e) => set("hook_type", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">{HOOK_TYPES.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
          <div className="col-span-2 space-y-1.5"><Label htmlFor="s-hook">Hook (prve 3 sekunde)</Label><Textarea id="s-hook" rows={2} value={d.hook} onChange={(e) => set("hook", e.target.value)} placeholder="Rečenica koja zaustavlja skrol" /></div>
          <div className="col-span-2 space-y-1.5">
            <div className="flex items-center justify-between"><Label htmlFor="s-script">Telo skripte</Label>
              {!d.script.trim() && <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => set("script", VSL_SKELETON)}><Wand2 className="h-3.5 w-3.5" /> Ubaci VSL kostur</Button>}</div>
            <Textarea id="s-script" rows={12} value={d.script} onChange={(e) => set("script", e.target.value)} placeholder="Problem → rešenje → dokaz → ponuda" />
          </div>
          <div className="col-span-2 space-y-1.5"><Label htmlFor="s-cta">CTA (poziv na akciju)</Label><Textarea id="s-cta" rows={2} value={d.cta} onChange={(e) => set("cta", e.target.value)} placeholder="npr. Klikni na link i poruči uz 20% popusta" /></div>
          <p className={`col-span-2 text-xs ${secs > 60 ? "text-warning" : "text-muted-foreground"}`}>{wordCount(d.hook, d.script, d.cta)} reči · oko {secs} s govora{secs > 60 ? " — duže od 60 s, za reel razmisli o skraćivanju" : ""}</p>
          <DialogFooter className="col-span-2 flex-wrap gap-2">
            <Button type="button" variant="ghost" onClick={() => copy(fullScript(d))}><Copy className="h-4 w-4" /> Kopiraj celu skriptu</Button>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Otkaži</Button>
            <Button type="submit" disabled={save.isPending}>Sačuvaj</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Pregled „Skripte“: skripte klijenata + šabloni za ponovnu upotrebu. */
export function ScriptsView({ creatives, clientFilter }: { creatives: Creative[]; clientFilter: string }) {
  const clients = useRows("clients").data ?? [];
  const save = useSave("creatives");
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "templates" | "clients">("all");
  const [edit, setEdit] = useState<{ creative?: Creative | undefined; asTemplate?: boolean } | null>(null);
  const [targetClient, setTargetClient] = useState<Record<string, string>>({});

  const list = creatives
    .filter((c) => c.is_template || c.script || c.hook)
    .filter((c) => (only === "all" || (only === "templates") === c.is_template) && (c.is_template || !clientFilter || c.client_id === clientFilter))
    .filter((c) => !q || [c.title, c.hook, c.script, c.cta].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.is_template) - Number(a.is_template) || b.created_at.localeCompare(a.created_at));
  const activeClients = clients.filter((c) => !c.archived && (c.stage === "active" || c.stage === "paused"));

  const applyTemplate = async (t: Creative) => {
    const clientId = targetClient[t.id];
    if (!clientId) { toast.error("Izaberi klijenta."); return; }
    const name = clients.find((c) => c.id === clientId)?.name ?? "";
    try {
      await save.mutateAsync({ values: { title: `${t.title} — ${name}`, kind: t.kind, client_id: clientId, hook: t.hook, hook_type: t.hook_type, script: t.script, cta: t.cta, brief: t.brief, production_status: "script", status: "script", responsible_person: clients.find((c) => c.id === clientId)?.responsible_person ?? null } });
      toast.success(`Kreativa napravljena za ${name} (faza Scenario) — prilagodi skriptu`);
    } catch { /* greška je već prikazana */ }
  };
  const saveAsTemplate = async (c: Creative) => {
    try {
      await save.mutateAsync({ values: { title: c.title, kind: c.kind, hook: c.hook, hook_type: c.hook_type, script: c.script, cta: c.cta, brief: c.brief, is_template: true, production_status: "ready", status: "ready" } });
      toast.success("Sačuvano kao šablon");
    } catch { /* greška je već prikazana */ }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Pretraži skripte" placeholder="Pretraži hook, tekst, CTA…" className="h-9 max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-1" role="group" aria-label="Vrsta skripti">
          {([["all", "Sve"], ["templates", "Šabloni"], ["clients", "Za klijente"]] as const).map(([v, l]) => <Button key={v} size="sm" variant={only === v ? "secondary" : "ghost"} onClick={() => setOnly(v)}>{l}</Button>)}
        </div>
        <Button size="sm" onClick={() => setEdit({ asTemplate: true })}><Plus className="h-4 w-4" /> Novi šablon</Button>
      </div>
      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Još nema skripti. Napravi prvi <b>šablon</b> (npr. tvoj najbolji VSL kostur), a skripte za klijente pišeš klikom na <FileText className="inline h-3.5 w-3.5" /> na kartici kreative.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((c) => {
          const secs = scriptSeconds(c.hook, c.script, c.cta);
          return (
            <article key={c.id} className="flex min-w-0 flex-col rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <Button variant="ghost" className="h-auto min-w-0 justify-start whitespace-normal break-words p-0 text-left font-medium" onClick={() => setEdit({ creative: c })}>{c.title}</Button>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${c.is_template ? "bg-primary/10 text-primary" : "bg-secondary"}`}>{c.is_template ? "Šablon" : clients.find((x) => x.id === c.client_id)?.name ?? "—"}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{labelOf(CREATIVE_KINDS, c.kind)}{c.hook_type ? ` · ${labelOf(HOOK_TYPES, c.hook_type)}` : ""}{!c.is_template ? ` · ${labelOf(CREATIVE_STATUSES, c.production_status)}` : ""} · ~{secs} s</p>
              {c.hook && <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words text-sm">„{c.hook}“</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => copy(fullScript(c))}><Copy className="h-3.5 w-3.5" /> Kopiraj</Button>
                {c.is_template ? (
                  <>
                    <select aria-label={`Klijent za ${c.title}`} value={targetClient[c.id] ?? ""} onChange={(e) => setTargetClient((s) => ({ ...s, [c.id]: e.target.value }))} className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs">
                      <option value="">{activeClients.length ? "Za klijenta…" : "Nema aktivnih klijenata"}</option>
                      {activeClients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                    <Button size="sm" variant="secondary" className="h-7 px-2 text-xs" disabled={!targetClient[c.id] || save.isPending} onClick={() => applyTemplate(c)}>Koristi</Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={save.isPending} onClick={() => saveAsTemplate(c)}>Sačuvaj kao šablon</Button>
                )}
              </div>
            </article>
          );
        })}</div>
      )}
      <ScriptDialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} creative={edit?.creative} asTemplate={edit?.asTemplate} />
    </div>
  );
}
