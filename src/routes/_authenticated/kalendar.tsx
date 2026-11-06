import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { srLatn } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { eventFields } from "@/lib/fields";
import { calendarItems, type CalendarItem } from "@/lib/agency";
import { useRemove, useRows } from "@/lib/crm";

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
  creative: { label: "Rok kreative", cls: "bg-destructive/10 text-destructive" },
};

function CalendarPage() {
  const events = useRows("calendar_events").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("calendar_events");
  const dlg = useDialog();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [day, setDay] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const items = useMemo(() => calendarItems(events, tasks, creatives), [events, tasks, creatives]);
  const byDay = (d: string) => items.filter((i) => i.date === d);
  const days: Date[] = [];
  for (let d = startOfWeek(month, { weekStartsOn: 1 }); d <= endOfWeek(endOfMonth(month), { weekStartsOn: 1 }); d = addDays(d, 1)) days.push(d);
  const today = format(new Date(), "yyyy-MM-dd");
  const selected = byDay(day);
  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name;
  const editItem = (i: CalendarItem) => {
    const ev = events.find((e) => e.id === i.id);
    if (i.source === "event" && ev) dlg.edit({ ...ev, start_time: ev.start_time.slice(0, 5), end_time: ev.end_time.slice(0, 5) });
  };

  return (
    <div>
      <PageHeader title="Kalendar" subtitle="Sastanci, snimanja i rokovi." action={<Button onClick={() => dlg.create({ event_date: day, start_time: "09:00", end_time: "10:00" })}><Plus /> Novi događaj</Button>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="dashboard-section">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-medium capitalize">{format(month, "LLLL yyyy", { locale: srLatn })}</h2>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" aria-label="Prethodni mesec" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></Button>
              <Button variant="ghost" size="sm" onClick={() => { setMonth(startOfMonth(new Date())); setDay(today); }}>Danas</Button>
              <Button variant="ghost" size="icon" aria-label="Sledeći mesec" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"].map((d) => <div key={d} className="pb-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const key = format(d, "yyyy-MM-dd");
              const list = byDay(key);
              return (
                <button key={key} type="button" onClick={() => setDay(key)}
                  className={`min-h-20 rounded-lg border p-1.5 text-left transition-colors sm:min-h-24 ${key === day ? "border-primary bg-primary/5" : "border-border/60 bg-card/50 hover:bg-card"} ${isSameMonth(d, month) ? "" : "opacity-40"}`}>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${key === today ? "bg-primary text-primary-foreground" : ""}`}>{format(d, "d")}</span>
                  <div className="mt-1 space-y-0.5">
                    {list.slice(0, 2).map((i) => <div key={i.source + i.id} className={`truncate rounded px-1 text-[10px] ${KIND[i.kind]?.cls ?? ""}`}>{i.time && `${i.time} `}{i.title}</div>)}
                    {list.length > 2 && <div className="text-[10px] text-muted-foreground">+{list.length - 2}</div>}
                  </div>
                </button>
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
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => editItem(i)}>
                  <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] ${KIND[i.kind]?.cls ?? ""}`}>{KIND[i.kind]?.label}</span>
                  <div className="break-words font-medium">{i.time && `${i.time} · `}{i.title}</div>
                  {clientName(i.client_id) && <div className="text-xs text-muted-foreground">{clientName(i.client_id)}</div>}
                </button>
                {i.source === "event" && <Button variant="ghost" size="icon" aria-label="Obriši događaj" onClick={() => remove.mutate(i.id)}><Trash2 className="h-4 w-4" /></Button>}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <RecordDialog table="calendar_events" title="događaj" fields={eventFields} {...dlg} />
    </div>
  );
}
