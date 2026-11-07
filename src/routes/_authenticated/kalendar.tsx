import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { addDays, addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { srLatn } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { eventFields, taskFields, creativeFields, clientFields } from "@/lib/fields";
import { calendarItems, type CalendarItem } from "@/lib/agency";
import { belgradeToday, useRemove, useRows } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/kalendar")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Kalendar — AdDesk CRM" },
      { name: "description", content: "Sastanci, snimanja, rokovi zadataka i kreativa na jednom mestu." },
      { property: "og:title", content: "Kalendar — AdDesk CRM" },
      { property: "og:description", content: "Sastanci, snimanja, rokovi zadataka i kreativa na jednom mestu." },
    ],
  }),
  component: CalendarPage,
});

const KIND: Record<string, { label: string; cls: string }> = {
  meeting: { label: "Sastanak", cls: "bg-primary/15 text-primary" },
  shoot: { label: "Snimanje", cls: "bg-success/15 text-success" },
  other: { label: "Ostalo", cls: "bg-secondary text-foreground" },
  task: { label: "Zadatak", cls: "bg-warning/15 text-warning" },
  followup: { label: "Kontakt", cls: "bg-accent text-accent-foreground" },
  creative: { label: "Rok kreative", cls: "bg-destructive/10 text-destructive" },
};

function CalendarPage() {
  const events = useRows("calendar_events").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("calendar_events");
  const dlg = useDialog();
  const taskDlg = useDialog(), creativeDlg = useDialog(), leadDlg = useDialog();
  const [view, setView] = useState<"month" | "week" | "agenda">("month");
  const [client, setClient] = useState("");
  const [kind, setKind] = useState("");
  const [month, setMonth] = useState(() => startOfMonth(new Date(belgradeToday() + "T12:00")));
  const [day, setDay] = useState(() => belgradeToday());
  const items = useMemo(() => calendarItems(events, tasks, creatives, clients).filter((i) => (!client || i.client_id === client) && (!kind || i.kind === kind)), [events, tasks, creatives, clients, client, kind]);
  const byDay = (d: string) => items.filter((i) => i.date === d);
  const days: Date[] = [];
  for (let d = startOfWeek(month, { weekStartsOn: 1 }); d <= endOfWeek(view === "month" ? endOfMonth(month) : month, { weekStartsOn: 1 }); d = addDays(d, 1)) days.push(d);
  const today = belgradeToday();
  const selected = byDay(day);
  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name;
  const editItem = (i: CalendarItem) => {
    if (i.source === "task") { const row = tasks.find((r) => r.id === i.id); if (row) taskDlg.edit(row); }
    if (i.source === "creative") { const row = creatives.find((r) => r.id === i.id); if (row) creativeDlg.edit(row); }
    if (i.source === "lead") { const row = clients.find((r) => r.id === i.id); if (row) leadDlg.edit(row); }
    const ev = events.find((e) => e.id === i.id);
    if (i.source === "event" && ev) dlg.edit({ ...ev, start_time: ev.start_time.slice(0, 5), end_time: ev.end_time.slice(0, 5) });
  };

  return (
    <div>
      <PageHeader title="Kalendar" subtitle="Sastanci, snimanja i rokovi." action={<Button onClick={() => dlg.create({ event_date: day, start_time: "09:00", end_time: "10:00" })}><Plus /> Novi događaj</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {([["month","Mesec"],["week","Nedelja"],["agenda","Agenda"]] as const).map(([value,label]) => <Button key={value} size="sm" variant={view === value ? "secondary" : "ghost"} onClick={() => setView(value)}>{label}</Button>)}
        <select aria-label="Klijent u kalendaru" className="h-9 max-w-full rounded-md border border-input bg-background px-3 text-sm" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Svi klijenti / leadovi</option>{clients.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Vrsta obaveze" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Sve obaveze</option>{Object.entries(KIND).map(([value,{label}]) => <option key={value} value={value}>{label}</option>)}</select>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="dashboard-section">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-medium capitalize">{format(month, "LLLL yyyy", { locale: srLatn })}</h2>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" aria-label="Prethodni period" onClick={() => setMonth(view === "month" ? addMonths(month, -1) : addWeeks(month, -1))}><ChevronLeft /></Button>
              <Button variant="ghost" size="sm" onClick={() => { setMonth(startOfMonth(new Date(belgradeToday() + "T12:00"))); setDay(today); }}>Danas</Button>
              <Button variant="ghost" size="icon" aria-label="Sledeći period" onClick={() => setMonth(view === "month" ? addMonths(month, 1) : addWeeks(month, 1))}><ChevronRight /></Button>
            </div>
          </div>
          <div className={`${view === "month" ? "grid" : "hidden"} grid-cols-7 gap-1 text-center text-xs text-muted-foreground`}>
            {["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"].map((d) => <div key={d} className="pb-2">{d}</div>)}
          </div>
          <div className={view === "month" ? "grid grid-cols-7 gap-1" : view === "week" ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-2"}>
            {days.map((d) => {
              const key = format(d, "yyyy-MM-dd");
              const list = byDay(key);
              return (
                <Button variant="ghost" key={key} type="button" aria-label={`Izaberi ${key}`} onClick={() => setDay(key)}
                  className={`block h-auto min-w-0 whitespace-normal min-h-20 rounded-lg border p-1.5 text-left transition-colors sm:min-h-24 ${key === day ? "border-primary bg-primary/5" : "border-border/60 bg-card/50 hover:bg-card"} ${isSameMonth(d, month) ? "" : "opacity-40"}`}>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${key === today ? "bg-primary text-primary-foreground" : ""}`}>{format(d, "d")}</span>{view !== "month" && <span className="ml-2 text-xs text-muted-foreground">{format(d, "EEE", { locale: srLatn })}</span>}
                  <div className="mt-1 space-y-0.5">
                    {list.slice(0, view === "month" ? 2 : list.length).map((i) => <div key={i.source + i.id} className={`truncate rounded px-1 text-[10px] ${KIND[i.kind]?.cls ?? ""}`}>{i.time && `${i.time} `}{i.title}</div>)}
                    {view === "month" && list.length > 2 && <div className="text-[10px] text-muted-foreground">+{list.length - 2}</div>}
                  </div>
                </Button>
              );
            })}
          </div>
        </section>
        <section className="dashboard-section">
          <h2 className="mb-4 text-sm font-medium">{format(new Date(day + "T00:00"), "EEEE, d. MMMM", { locale: srLatn })}</h2>
          {selected.length === 0 && <p className="py-6 text-sm text-muted-foreground">Ništa zakazano za ovaj dan.</p>}
          <ul className="space-y-2">
            {selected.map((i) => (
              <li key={i.source + i.id} className="dashboard-row text-sm">
                <Button variant="ghost" type="button" className="block h-auto min-w-0 flex-1 whitespace-normal text-left" onClick={() => editItem(i)}>
                  <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] ${KIND[i.kind]?.cls ?? ""}`}>{KIND[i.kind]?.label}</span>
                  <div className="break-words font-medium">{i.time && `${i.time} · `}{i.title}</div>
                  {clientName(i.client_id) && <div className="text-xs text-muted-foreground">{clientName(i.client_id)}</div>}
                </Button>
                {i.source === "event" && <Button variant="ghost" size="icon" aria-label="Obriši događaj" onClick={() => remove.mutate(i.id)}><Trash2 className="h-4 w-4" /></Button>}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <RecordDialog table="tasks" title="zadatak" fields={taskFields} {...taskDlg} />
      <RecordDialog table="creatives" title="kreativa" fields={creativeFields} {...creativeDlg} />
      <RecordDialog table="clients" title="lead" fields={clientFields} {...leadDlg} />
      <RecordDialog table="calendar_events" title="događaj" fields={eventFields} {...dlg} />
    </div>
  );
}
