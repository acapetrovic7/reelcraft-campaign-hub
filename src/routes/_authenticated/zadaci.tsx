import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { taskFields } from "@/lib/fields";
import { PRIORITIES, fmtDate, isOverdue, labelOf, useRemove, useRows, useSave } from "@/lib/crm";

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
  const [showDone, setShowDone] = useState(false);
  const list = data
    .filter((t) => showDone || !t.done)
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));

  return (
    <div className="max-w-3xl">
      <PageHeader title="Zadaci" subtitle="Dnevne aktivnosti i rokovi." />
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
      <label className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Checkbox checked={showDone} onCheckedChange={(v) => setShowDone(!!v)} /> Prikaži završene
      </label>
      <div className="divide-y rounded-xl border bg-card">
        {list.length === 0 && <p className="p-6 text-sm text-muted-foreground">Nema zadataka.</p>}
        {list.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <Checkbox checked={t.done} onCheckedChange={(v) => save.mutate({ id: t.id, values: { done: !!v } })} />
            <button onClick={() => dlg.edit(t)} className={`flex-1 text-left ${t.done ? "text-muted-foreground line-through" : ""}`}>
              {t.title}
            </button>
            {t.priority === "high" && <span className="text-xs text-primary">{labelOf(PRIORITIES, t.priority)}</span>}
            <span className="text-xs text-muted-foreground">{clients.find((c) => c.id === t.client_id)?.name}</span>
            <span className={`w-14 text-right text-xs ${!t.done && isOverdue(t.due_date) ? "text-destructive" : "text-muted-foreground"}`}>
              {fmtDate(t.due_date)}
            </span>
            <button aria-label="Obriši" onClick={() => remove.mutate(t.id)} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...dlg} />
    </div>
  );
}
