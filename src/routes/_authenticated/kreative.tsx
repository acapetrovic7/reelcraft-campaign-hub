import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ExternalLink, Plus, Trophy, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Board } from "@/components/Board";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { creativeFields } from "@/lib/fields";
import { winningCreatives } from "@/lib/operations";
import { ADVERTISING_STATUSES, RESULT_STATUSES, CREATIVE_KINDS, CREATIVE_STATUSES, fmtDate, isOverdue, labelOf, useRows, useSave } from "@/lib/crm";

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
  const [view, setView] = useState<"production" | "winners">("production");
  const people = [...new Set(data.map((c) => c.responsible_person).filter(Boolean))] as string[];
  const items = data.filter((c) => (!client || c.client_id === client) && (!kind || c.kind === kind) && (!person || c.responsible_person === person));
  const winners = winningCreatives(items);

  return (
    <div>
      <PageHeader
        title="Kreative"
        subtitle="VSL reelovi i static oglasi — od ideje do winnera."
        action={<Button onClick={() => dlg.create({ client_id: client })}><Plus className="h-4 w-4" /> Nova kreativa</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="flex gap-1" role="group" aria-label="Prikaz kreativa">
          <Button variant={view === "production" ? "secondary" : "ghost"} aria-pressed={view === "production"} onClick={() => setView("production")}><Columns3 className="h-4 w-4" /> Produkcija</Button>
          <Button variant={view === "winners" ? "secondary" : "ghost"} aria-pressed={view === "winners"} onClick={() => setView("winners")}><Trophy className="h-4 w-4" /> Pobednici ({winners.length})</Button>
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
      </div>
      {view === "winners" ? (
        winners.length === 0 ? <div className="border border-dashed rounded-lg p-10 text-center text-sm text-muted-foreground">Nema pobedničkih kreativa za izabrane filtere.</div> :
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {winners.map((c) => (
            <article key={c.id} className="min-w-0 rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <Button variant="ghost" className="h-auto min-w-0 justify-start whitespace-normal break-words p-0 text-left" onClick={() => dlg.edit(c)}>{c.title}</Button>
                <Trophy className="h-4 w-4 shrink-0 text-primary" aria-label="Winner" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{clients.find((x) => x.id === c.client_id)?.name ?? "—"} · {labelOf(CREATIVE_KINDS, c.kind)}</p>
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
    </div>
  );
}
