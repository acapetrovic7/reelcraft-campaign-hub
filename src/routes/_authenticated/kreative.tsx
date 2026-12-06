import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ExternalLink, Plus, Trophy, Columns3, CalendarPlus, Check, RotateCcw, Sparkles, FileText, Lightbulb } from "lucide-react";
import { BriefDialog, HooksView, type BriefStart } from "@/components/Hooks";
import { ScriptDialog, ScriptsView } from "@/components/Scripts";
import { scriptSeconds } from "@/lib/content";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Board } from "@/components/Board";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { creativeFields } from "@/lib/fields";
import { winningCreatives } from "@/lib/operations";
import { winnerCandidate } from "@/lib/health";
import { ADVERTISING_STATUSES, APPROVAL_STATUSES, HOOK_TYPES, RESULT_STATUSES, CREATIVE_KINDS, CREATIVE_STATUSES, eur, fmtDate, isOverdue, labelOf, usePlanCreatives, useRows, useSave } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/kreative")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Kreative — AdDesk CRM" },
      { name: "description", content: "Produkcija VSL reelova i static oglasa od ideje do winnera." },
      { property: "og:title", content: "Kreative — AdDesk CRM" },
      { property: "og:description", content: "Produkcija VSL reelova i static oglasa od ideje do winnera." },
    ],
  }),
  component: Creatives,
});

function Creatives() {
  const { data = [] } = useRows("creatives");
  const clients = useRows("clients").data ?? [];
  const save = useSave("creatives");
  const dlg = useDialog();
  const [client, setClient] = useState("");
  const [kind, setKind] = useState("");
  const [person, setPerson] = useState("");
  const [hookType, setHookType] = useState("");
  const plan = usePlanCreatives();
  const clientOf = (id: string | null) => clients.find((x) => x.id === id);
  const [view, setView] = useState<"production" | "winners" | "scripts" | "hooks">("production");
  const [briefOpen, setBriefOpen] = useState(false);
  const [briefStart, setBriefStart] = useState<BriefStart>();
  const openBrief = (start?: BriefStart) => { setBriefStart(start ?? { clientId: client }); setBriefOpen(true); };
  const [scriptFor, setScriptFor] = useState<(typeof data)[number] | undefined>();
  const people = [...new Set(data.map((c) => c.responsible_person).filter(Boolean))] as string[];
  const items = data.filter((c) => !c.is_template).filter((c) => (!client || c.client_id === client) && (!kind || c.kind === kind) && (!person || c.responsible_person === person));
  const winners = winningCreatives(items).filter((c) => !hookType || c.hook_type === hookType);
  const candidates = items.filter((c) => winnerCandidate(c, clientOf(c.client_id)));

  return (
    <div>
      <PageHeader
        title="Kreative"
        subtitle="VSL reelovi i static oglasi — od ideje do winnera."
        action={<div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={plan.isPending} onClick={() => plan.mutate()} title="Za svakog aktivnog klijenta pravi kartice po kvoti paketa (VSL + statika), sa rokovima kroz mesec. Ne pravi duplikate."><CalendarPlus className="h-4 w-4" /> Isplaniraj ovaj mesec</Button>
          <Button variant="secondary" onClick={() => openBrief()}><Sparkles className="h-4 w-4" /> Brief generator</Button>
          <Button onClick={() => dlg.create({ client_id: client })}><Plus className="h-4 w-4" /> Nova kreativa</Button>
        </div>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="flex gap-1" role="group" aria-label="Prikaz kreativa">
          <Button variant={view === "production" ? "secondary" : "ghost"} aria-pressed={view === "production"} onClick={() => setView("production")}><Columns3 className="h-4 w-4" /> Produkcija</Button>
          <Button variant={view === "winners" ? "secondary" : "ghost"} aria-pressed={view === "winners"} onClick={() => setView("winners")}><Trophy className="h-4 w-4" /> Pobednici ({winners.length})</Button>
          <Button variant={view === "scripts" ? "secondary" : "ghost"} aria-pressed={view === "scripts"} onClick={() => setView("scripts")}><FileText className="h-4 w-4" /> Skripte</Button>
          <Button variant={view === "hooks" ? "secondary" : "ghost"} aria-pressed={view === "hooks"} onClick={() => setView("hooks")}><Lightbulb className="h-4 w-4" /> Hookovi</Button>
        </div>
        <select value={client} onChange={(e) => setClient(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi klijenti</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi tipovi</option>
          {CREATIVE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        <select aria-label="Osoba" value={person} onChange={(e) => setPerson(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Sve osobe</option>
          {people.map((p) => <option key={p}>{p}</option>)}
        </select>
        {view === "winners" && <select aria-label="Tip hooka" value={hookType} onChange={(e) => setHookType(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi tipovi hooka</option>
          {HOOK_TYPES.filter((h) => h.value).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
        </select>}
      </div>
      {candidates.length > 0 && view === "production" && (
        <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
          <span className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-primary" /> Kandidati za Winner ({candidates.length})</span>
          <p className="mt-1 text-xs text-muted-foreground">Test metrike su bar 20% bolje od cilja klijenta (uz min. 30 € potrošnje). Otvori karticu, potvrdi i upiši razlog pobede.</p>
          <div className="mt-2 flex flex-wrap gap-2">{candidates.map((c) => <Button key={c.id} size="sm" variant="secondary" onClick={() => dlg.edit({ ...c, result_status: "winner" })}>{c.title}</Button>)}</div>
        </div>
      )}
      {view === "hooks" ? <HooksView creatives={data} clients={clients} clientFilter={client} onUse={openBrief} /> : view === "scripts" ? <ScriptsView creatives={data} clientFilter={client} /> : view === "winners" ? (
        winners.length === 0 ? <div className="border border-dashed rounded-lg p-10 text-center text-sm text-muted-foreground">Nema pobedničkih kreativa za izabrane filtere.</div> :
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {winners.map((c) => (
            <article key={c.id} className="min-w-0 rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <Button variant="ghost" className="h-auto min-w-0 justify-start whitespace-normal break-words p-0 text-left" onClick={() => dlg.edit(c)}>{c.title}</Button>
                <Trophy className="h-4 w-4 shrink-0 text-primary" aria-label="Winner" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{clients.find((x) => x.id === c.client_id)?.name ?? "—"} · {labelOf(CREATIVE_KINDS, c.kind)}{c.hook_type ? ` · ${labelOf(HOOK_TYPES, c.hook_type)}` : ""}</p>
              {(c.test_cpa != null || c.test_roas != null || c.hook_rate != null) && (
                <div className="mt-3 flex flex-wrap gap-1 text-xs">
                  {c.test_spend != null && <span className="rounded bg-secondary px-2 py-0.5">Potrošnja {eur(c.test_spend)}</span>}
                  {c.test_cpa != null && <span className="rounded bg-secondary px-2 py-0.5">CPA {eur(c.test_cpa)}</span>}
                  {c.test_roas != null && <span className="rounded bg-secondary px-2 py-0.5">ROAS {Number(c.test_roas).toFixed(2)}x</span>}
                  {c.hook_rate != null && <span className="rounded bg-secondary px-2 py-0.5">Hook {c.hook_rate}%</span>}
                  {c.hold_rate != null && <span className="rounded bg-secondary px-2 py-0.5">Hold {c.hold_rate}%</span>}
                  {c.ctr != null && <span className="rounded bg-secondary px-2 py-0.5">CTR {c.ctr}%</span>}
                </div>
              )}
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Hook / ugao</dt><dd className="mt-1 whitespace-pre-wrap break-words">{c.hook?.trim() || "Nije unet"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Razlog pobede</dt><dd className="mt-1 whitespace-pre-wrap break-words">{c.winner_reason?.trim() || "Nije unet"}</dd></div>
              </dl>
              {c.link && <a className="mt-4 inline-flex items-center gap-2 text-sm text-primary break-all" href={c.link} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4 shrink-0" /> Otvori kreativu</a>}
            </article>
          ))}
        </div>
      ) : <Board
        columns={CREATIVE_STATUSES}
        items={items}
        getColumn={(c) => c.production_status}
        onMove={(c, status) => save.mutate({ id: c.id, values: { production_status: status } })}
        renderCard={(c) => (
          <div className="w-full text-left">
            <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal p-0" onClick={() => dlg.edit(c)}>{c.title}</Button>
            <div className="mt-2 flex flex-wrap gap-1 text-xs"><span className="rounded bg-secondary px-2 py-1">{labelOf(ADVERTISING_STATUSES, c.advertising_status)}</span><span className="rounded bg-accent px-2 py-1">{labelOf(RESULT_STATUSES, c.result_status)}</span></div>
            {c.responsible_person && <p className="mt-1 text-xs text-muted-foreground">{c.responsible_person} · v{c.version}</p>}
            <Button size="sm" variant="ghost" className="mt-1 h-6 px-1 text-xs text-muted-foreground" onClick={(e) => { e.stopPropagation(); setScriptFor(c); }}><FileText className="h-3 w-3" /> {c.script || c.hook ? `Skripta · ~${scriptSeconds(c.hook, c.script, c.cta)} s` : "Napiši skriptu"}</Button>
            {c.approval_status !== "internal" && <p className={`mt-1 text-xs ${c.approval_status === "approved" ? "text-success" : c.approval_status === "changes" ? "text-destructive" : "text-warning"}`}>{labelOf(APPROVAL_STATUSES, c.approval_status)}{c.approval_status === "sent" && c.approval_sent_at ? ` · ${fmtDate(c.approval_sent_at)}` : ""}{c.revision_count > 0 ? ` · ${c.revision_count}. runda izmena` : ""}</p>}
            {c.production_status === "review" && (
              <div className="mt-2 flex gap-1">
                <Button size="sm" variant="secondary" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); save.mutate({ id: c.id, values: { approval_status: "approved" } }); }}><Check className="h-3 w-3" /> Odobreno</Button>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); dlg.edit({ ...c, approval_status: "changes" }); }}><RotateCcw className="h-3 w-3" /> Izmene</Button>
              </div>
            )}
            <div className="mt-1 text-xs text-muted-foreground">{clients.find((x) => x.id === c.client_id)?.name ?? "—"}</div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="rounded-full bg-accent px-2 py-0.5">{labelOf(CREATIVE_KINDS, c.kind)}</span>
              <span className="flex items-center gap-2">
                {c.link && (
                  <a aria-label={`Otvori link: ${c.title}`} href={c.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {c.due_date && <span className={isOverdue(c.due_date) ? "text-destructive" : "text-muted-foreground"}>{fmtDate(c.due_date)}</span>}
              </span>
            </div>
          </div>
        )}
      />}
      <RecordDialog table="creatives" title="kreativa" fields={creativeFields} {...dlg} />
      <BriefDialog open={briefOpen} onOpenChange={setBriefOpen} start={briefStart} clients={clients} creatives={data} />
      <ScriptDialog open={!!scriptFor} onOpenChange={(o) => !o && setScriptFor(undefined)} creative={scriptFor} />
    </div>
  );
}
