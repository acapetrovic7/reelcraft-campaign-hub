import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { taskFields, recurringFields, FREQUENCIES } from "@/lib/fields";
import { PRIORITIES, TASK_STATUSES, fmtDate, isOverdue, labelOf, useGenerateRecurring, useRemove, useRows, useSave } from "@/lib/crm";

import { taskMatches, type TaskFilter } from "@/lib/operations";

export const Route = createFileRoute("/_authenticated/zadaci")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Zadaci — AdDesk CRM" },
      { name: "description", content: "Lista zadataka agencije po klijentu i roku." },
      { property: "og:title", content: "Zadaci — AdDesk CRM" },
      { property: "og:description", content: "Lista zadataka agencije po klijentu i roku." },
    ],
  }),
  component: Tasks,
});

function Tasks() {
  const { data = [] } = useRows("tasks");
  const clients = useRows("clients").data ?? [];
  const save = useSave("tasks");
  const remove = useRemove("tasks");
  const dlg = useDialog();
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<TaskFilter>("open");
  const routines = useRows("recurring_tasks").data ?? [];
  const removeR = useRemove("recurring_tasks");
  const gen = useGenerateRecurring();
  const rdlg = useDialog();
  const [client, setClient] = useState("");
  const [person, setPerson] = useState("");
  const people = [...new Set(data.map((t) => t.responsible_person).filter(Boolean))] as string[];
  const list = data
    .filter((t) => taskMatches(t, filter) && (!client || t.client_id === client) && (!person || t.responsible_person === person))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));

  return (
    <div className="max-w-3xl">
      <PageHeader title="Zadaci" subtitle="Dnevne aktivnosti i rokovi." action={<Button onClick={() => dlg.create()}><Plus /> Novi zadatak</Button>} />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          save.mutate({ values: { title: title.trim() } });
          setTitle("");
        }}
      >
        <Input placeholder="Npr. Poslati izveštaj klijentu…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit">Dodaj</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-1">{([ ["open", "Otvoreni"], ["today", "Danas"], ["overdue", "Kasni"], ["waiting_client", "Čeka klijenta"], ["done", "Završeni"] ] as const).map(([value, label]) => <Button key={value} size="sm" variant={filter === value ? "secondary" : "ghost"} onClick={() => setFilter(value)}>{label}</Button>)}
        <select aria-label="Klijent" className="h-8 rounded-md border bg-card px-2 text-sm" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Svi klijenti</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Osoba" className="h-8 rounded-md border bg-card px-2 text-sm" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Sve osobe</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
      </div>
      <div className="divide-y rounded-xl border bg-card">
        {list.length === 0 && <p className="p-6 text-sm text-muted-foreground">Nema zadataka.</p>}
        {list.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <Checkbox aria-label={`Završi ${t.title}`} checked={t.done} onCheckedChange={(v) => save.mutate({ id: t.id, values: { done: !!v } })} />
            <Button variant="ghost" onClick={() => dlg.edit(t)} className={`flex-1 text-left ${t.done ? "text-muted-foreground line-through" : ""}`}>
              {t.title}
            </Button>
            <span className="text-xs text-muted-foreground">{labelOf(TASK_STATUSES, t.status)}{t.responsible_person && ` · ${t.responsible_person}`}</span>
            {t.priority === "high" && <span className="text-xs text-primary">{labelOf(PRIORITIES, t.priority)}</span>}
            <span className="text-xs text-muted-foreground">{clients.find((c) => c.id === t.client_id)?.name}</span>
            <span className={`w-14 text-right text-xs ${!t.done && isOverdue(t.due_date) ? "text-destructive" : "text-muted-foreground"}`}>
              {fmtDate(t.due_date)}
            </span>
            <Button variant="ghost" size="icon" aria-label="Obriši zadatak" onClick={() => remove.mutate(t.id)} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...dlg} />
      <div className="mt-8 mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Ponavljajući zadaci</h2>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => rdlg.create({ frequency: "weekly", priority: "normal" })}><Plus /> Nova rutina</Button>
          <Button onClick={() => gen.mutate()} disabled={gen.isPending}>Generiši obaveze</Button>
        </div>
      </div>
      <div className="divide-y rounded-xl border bg-card">
        {routines.length === 0 && <p className="p-6 text-sm text-muted-foreground">Nema rutina. Npr. „Svakog ponedeljka proveri kampanje".</p>}
        {routines.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <Button variant="ghost" className="flex-1 justify-start" onClick={() => rdlg.edit(r)}>{r.title}</Button>
            <span className="text-xs text-muted-foreground">{labelOf(FREQUENCIES, r.frequency)}{r.responsible_person && ` · ${r.responsible_person}`} · {clients.find((c) => c.id === r.client_id)?.name ?? "Bez klijenta"}</span>
            <Button variant="ghost" size="icon" aria-label="Obriši rutinu" onClick={() => removeR.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </div>
      <RecordDialog table="recurring_tasks" title="rutinu" fields={recurringFields} {...rdlg} />
    </div>
  );
}
