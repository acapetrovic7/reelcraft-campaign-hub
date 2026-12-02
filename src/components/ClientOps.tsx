import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { ACTIVITY_KINDS, activityFields, clientFields, monthFields, packageFields } from "@/lib/fields";
import { belgradeToday, eur, fmtDate, labelOf, useRows, useSave, type Row } from "@/lib/crm";
import { ONBOARDING_ITEMS, monthlyDelivery, onboardingPct, profitability, type OnboardingState } from "@/lib/health";
import { invoicedByClient } from "@/lib/retention";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

type Client = Row<"clients">;

function Box({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="dashboard-section"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2>{action}</div>{children}</section>;
}

export function DeliveryAndProfit({ client }: { client: Client }) {
  const [month, setMonth] = useState(belgradeToday().slice(0, 7));
  const creatives = useRows("creatives").data ?? [];
  const campaigns = useRows("campaigns").data ?? [];
  const reports = useRows("campaign_reports").data ?? [];
  const events = useRows("calendar_events").data ?? [];
  const m = (useRows("client_months").data ?? []).find((x) => x.client_id === client.id && x.month.slice(0, 7) === month);
  const d = monthlyDelivery(client, month, { creatives, campaigns, reports, events, extraDelivered: m?.extra_delivered });
  const invoices = useRows("invoices").data ?? [];
  const settings = (useRows("agency_settings").data ?? [])[0];
  const hourlyCost = Number(settings?.hourly_cost ?? 0);
  const targetMargin = Number(settings?.target_margin_pct ?? 40) / 100;
  const p = profitability(Number(client.monthly_fee), m, { invoiced: invoicedByClient(invoices, month).get(client.id), hourlyCost });
  const pkg = useDialog(), md = useDialog();
  return (
    <>
      <Box title="Isporuka ovog meseca" action={<div className="flex gap-2"><Input type="month" aria-label="Mesec" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-8 w-40" /><Button size="sm" variant="ghost" onClick={() => pkg.edit(client)}>Paket</Button></div>}>
        {d.lines.length === 0 ? <p className="text-sm text-muted-foreground">Paket nije definisan. <Button size="sm" variant="link" onClick={() => pkg.edit(client)}>Podesi mesečni paket</Button></p> : (
          <ul className="space-y-2 text-sm">{d.lines.map((l) => (
            <li key={l.key}><div className="flex justify-between"><span>{l.label}</span><span className="tabular-nums">{l.done}/{l.target}</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-secondary"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${l.target ? Math.min(100, (l.done / l.target) * 100) : 100}%` }} /></div></li>))}</ul>)}
        {d.undated > 0 && <p className="mt-3 text-xs text-muted-foreground">Istorijski zapis bez datuma: {d.undated} spremnih kreativa (ne ulaze u mesečni broj).</p>}
      </Box>
      <Box title="Kapacitet i profitabilnost" action={<Button size="sm" variant="ghost" onClick={() => md.create(m ? { ...m } : undefined)}>Unesi sate/troškove</Button>}>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {[["Prihod (fakturisano ili retainer)", eur(p.revenue)], ["Planirani sati", m?.planned_hours ?? "—"], ["Stvarni sati", m?.actual_hours ?? "—"], ["Trošak (spoljni + sati × " + eur(hourlyCost) + ")", eur(p.cost)], ["Marža", `${eur(p.margin)} · ${p.marginPct == null ? "—" : Math.round(p.marginPct * 100) + "%"}`], ["Zarada po satu", p.perHour == null ? "—" : eur(p.perHour)]].map(([k, v]) => <div key={String(k)}><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {p.marginPct != null && p.hours > 0 && p.marginPct < targetMargin && <p className="mt-3 text-xs text-destructive">Marža je ispod cilja od {Math.round(targetMargin * 100)}% — razmisli o povećanju cene ili smanjenju obima.</p>}
        {!settings && <p className="mt-3 text-xs text-muted-foreground">Unesi internu cenu sata na Pregledu („Podešavanja profitabilnosti“) da bi trošak sati ušao u maržu.</p>}
      </Box>
      <RecordDialog table="clients" title="mesečni paket" fields={packageFields} {...pkg} />
      <RecordDialog table="client_months" title={`mesec ${month}`} fields={monthFields} fixed={{ client_id: client.id, month: `${month}-01` }} {...md} initial={m ? { ...m } : undefined} />
    </>
  );
}

export function Activities({ client }: { client: Client }) {
  const all = (useRows("client_activities").data ?? []).filter((a) => a.client_id === client.id);
  const [kind, setKind] = useState(""); const [q, setQ] = useState("");
  const dlg = useDialog(), cl = useDialog();
  const saveTask = useSave("tasks"), saveAct = useSave("client_activities");
  const list = all.filter((a) => (!kind || a.kind === kind) && (!q || [a.summary, a.decision, a.next_step].join(" ").toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.activity_date.localeCompare(a.activity_date) || b.created_at.localeCompare(a.created_at));
  const makeTask = async (a: Row<"client_activities">) => {
    const { data } = await (await import("@/integrations/supabase/client")).supabase.from("tasks").insert({ title: a.next_step!, client_id: client.id, due_date: a.next_contact_date, responsible_person: a.responsible_person }).select("id").single();
    if (data) { await saveAct.mutateAsync({ id: a.id, values: { task_id: data.id } }); saveTask.reset(); toast.success("Zadatak napravljen"); }
  };
  return (
    <Box title="Aktivnosti i dogovori" action={<Button size="sm" variant="ghost" onClick={() => dlg.create({ activity_date: belgradeToday(), kind: "call" })}>+ Dodaj</Button>}>
      <div className="mb-3 flex gap-2"><Input placeholder="Pretraga…" value={q} onChange={(e) => setQ(e.target.value)} className="h-8" />
        <select aria-label="Vrsta" value={kind} onChange={(e) => setKind(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs"><option value="">Sve vrste</option>{ACTIVITY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
      {list.length === 0 && <p className="text-sm text-muted-foreground">Još nema zabeleženih poziva i dogovora. Dodaj prvu aktivnost posle razgovora sa klijentom.</p>}
      <ol className="space-y-3 border-l pl-4">{list.map((a) => (
        <li key={a.id} className="text-sm">
          <div className="text-xs text-muted-foreground">{fmtDate(a.activity_date)} · {labelOf(ACTIVITY_KINDS, a.kind)} · {a.responsible_person || "—"} · uneto {new Date(a.created_at).toLocaleString("sr-RS", { dateStyle: "short", timeStyle: "short" })}</div>
          <button type="button" className="text-left hover:text-primary" onClick={() => dlg.edit(a)}>{a.summary}</button>
          {a.decision && <div className="text-xs">Odluka: {a.decision}</div>}
          {a.next_step && <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">Sledeći korak: {a.next_step} · {fmtDate(a.next_contact_date)}
            {a.task_id ? <span className="text-success">Zadatak postoji</span> : <Button size="sm" variant="secondary" className="h-6" onClick={() => makeTask(a)}>Napravi zadatak</Button>}
            <Button size="sm" variant="ghost" className="h-6" onClick={() => cl.edit({ ...client, next_step: a.next_step, next_contact_date: a.next_contact_date, last_contact_date: a.activity_date })}>Ažuriraj klijenta</Button></div>}
        </li>))}</ol>
      <RecordDialog table="client_activities" title="aktivnost" fields={activityFields} fixed={{ client_id: client.id }} {...dlg} />
      <RecordDialog table="clients" title="klijent" fields={clientFields} {...cl} />
    </Box>
  );
}

export function Onboarding({ client }: { client: Client }) {
  const save = useSave("clients");
  const qc = useQueryClient();
  const state = (client.onboarding ?? {}) as OnboardingState;
  const update = async (item: string, patch: OnboardingState[string]) => {
    await save.mutateAsync({ id: client.id, values: { onboarding: { ...state, [item]: { ...state[item], ...patch } } } });
    // Štikliranje stavke zatvara i automatski napravljen onboarding zadatak.
    if (patch.done !== undefined) {
      await supabase.from("tasks").update({ status: patch.done ? "done" : "open" }).eq("client_id", client.id).eq("onboarding_item", item);
      qc.invalidateQueries({ queryKey: ["tasks"] });
    }
  };
  return (
    <Box title={`Onboarding · ${onboardingPct(state)}%`}>
      <ul className="space-y-2 text-sm">{ONBOARDING_ITEMS.map((i) => (
        <li key={i} className="flex flex-wrap items-center gap-2">
          <Checkbox aria-label={i} checked={!!state[i]?.done} onCheckedChange={(v) => update(i, { done: !!v, date: v ? (state[i]?.date || belgradeToday()) : "" })} />
          <span className="min-w-40 flex-1">{i}</span>
          {state[i]?.done && <span className="text-xs text-muted-foreground">{fmtDate(state[i]?.date)}</span>}
          <Input aria-label={`Napomena ${i}`} placeholder="Napomena" defaultValue={state[i]?.note ?? ""} onBlur={(e) => e.target.value !== (state[i]?.note ?? "") && update(i, { note: e.target.value })} className="h-7 w-40 text-xs" />
        </li>))}</ul>
    </Box>
  );
}
