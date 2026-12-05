import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { addMonths, addQuarters, addWeeks, differenceInCalendarDays, format, parseISO, startOfMonth, startOfQuarter, startOfWeek } from "date-fns";
import { srLatn } from "date-fns/locale";
import { Copy, Download, Mail, Sparkles, Check } from "lucide-react";
import { belgradeToday, eur, type Row } from "@/lib/crm";

type Invoice = Row<"invoices">;
type Client = Row<"clients">;
type Grain = "week" | "month" | "quarter";

const GRAINS: { value: Grain; label: string }[] = [
  { value: "week", label: "Nedelja" },
  { value: "month", label: "Mesec" },
  { value: "quarter", label: "Kvartal" },
];
const PERIOD_TITLE: Record<Grain, string> = { week: "ove nedelje", month: "ovog meseca", quarter: "ovog kvartala" };

const day = (iso: string) => iso.slice(0, 10);
const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const paidOn = (i: Invoice) => day(i.paid_date ?? i.created_at);

function bucketStarts(grain: Grain, today: Date) {
  if (grain === "week") { const s = startOfWeek(today, { weekStartsOn: 1 }); return { starts: Array.from({ length: 13 }, (_, i) => addWeeks(s, i - 8)), current: 8 }; }
  if (grain === "month") { const s = startOfMonth(today); return { starts: Array.from({ length: 13 }, (_, i) => addMonths(s, i - 9)), current: 9 }; }
  const s = startOfQuarter(today); return { starts: Array.from({ length: 8 }, (_, i) => addQuarters(s, i - 5)), current: 5 };
}
function nextStart(grain: Grain, d: Date) { return grain === "week" ? addWeeks(d, 1) : grain === "month" ? addMonths(d, 1) : addQuarters(d, 1); }
function bucketLabel(grain: Grain, d: Date) {
  if (grain === "week") return format(d, "d. MMM", { locale: srLatn });
  if (grain === "month") return format(d, "LLL yy", { locale: srLatn });
  return `Q${Math.floor(d.getMonth() / 3) + 1} ${format(d, "yy")}`;
}
function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = [1, 2, 4, 6, 8, 10].find((m) => m * p >= v * 1.05) ?? 10;
  return n * p;
}
const compact = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k €` : `${Math.round(v)} €`);

export function ReceivablesHero({ invoices, clients }: { invoices: Invoice[]; clients: Client[] }) {
  const [grain, setGrain] = useState<Grain>("month");
  const [hover, setHover] = useState<number | null>(null);
  const todayIso = belgradeToday();
  const today = parseISO(todayIso);

  const { buckets, current } = useMemo(() => {
    const { starts, current } = bucketStarts(grain, today);
    const unpaid = invoices.filter((i) => i.status === "unpaid");
    const paid = invoices.filter((i) => i.status === "paid");
    const buckets = starts.map((s, idx) => {
      const from = ymd(s), to = ymd(nextStart(grain, s));
      const inRange = (d: string) => d >= from && d < to;
      const collected = paid.filter((i) => inRange(paidOn(i))).reduce((sum, i) => sum + Number(i.amount), 0);
      // Očekivano: neplaćene fakture sa rokom u periodu (tekući period uključuje i dospele nenaplaćene).
      const expected = idx < current ? 0 : unpaid.filter((i) => i.due_date && (inRange(day(i.due_date)) || (idx === current && day(i.due_date) < from))).reduce((sum, i) => sum + Number(i.amount), 0);
      return { label: bucketLabel(grain, s), collected, expected, past: idx < current, isCurrent: idx === current };
    });
    return { buckets, current };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, grain, todayIso]);

  const cur = buckets[current] ?? { collected: 0, expected: 0 };
  const max = niceMax(Math.max(...buckets.map((b) => b.collected + b.expected)));
  const ticks = [max, (max * 3) / 4, max / 2, max / 4, 0];

  const unpaid = invoices.filter((i) => i.status === "unpaid");
  const late = unpaid.filter((i) => i.due_date && day(i.due_date) < todayIso);
  const upcoming = unpaid.filter((i) => !late.includes(i));
  const sum = (list: Invoice[]) => list.reduce((s, i) => s + Number(i.amount), 0);
  const avgDays = (fromOffset: number, toOffset: number) => {
    const list = invoices.filter((i) => i.status === "paid" && i.paid_date).filter((i) => {
      const ago = differenceInCalendarDays(today, parseISO(day(i.paid_date!)));
      return ago >= fromOffset && ago < toOffset;
    });
    if (!list.length) return null;
    return Math.round(list.reduce((s, i) => s + Math.max(0, differenceInCalendarDays(parseISO(day(i.paid_date!)), parseISO(day(i.created_at)))), 0) / list.length);
  };
  const daysNow = avgDays(0, 90), daysPrev = avgDays(90, 180);
  const daysDelta = daysNow != null && daysPrev != null ? daysNow - daysPrev : null;

  const exportCsv = () => {
    const name = (id: string | null) => clients.find((c) => c.id === id)?.name ?? "";
    const rows = [["Broj", "Klijent", "Opis", "Iznos", "Valuta", "Status", "Rok", "Plaćeno"], ...invoices.map((i) => [i.invoice_number ?? "", name(i.client_id), i.description, String(i.amount), i.currency, i.status, i.due_date ?? "", i.paid_date ?? ""])];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `fakture-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const shown = hover ?? current;
  const tip = buckets[shown];
  const tipText = tip ? (tip.past ? `${eur(tip.collected)} naplaćeno` : tip.expected > 0 ? `${eur(tip.expected)} očekivano` : `${eur(tip.collected)} naplaćeno`) : "";

  return (
    <section aria-label="Naplata">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3"><h1 className="text-[2rem] font-semibold leading-none">Pregled</h1><span className="text-muted-foreground">{format(today, "EEE, d. MMM", { locale: srLatn })}</span></div>
        <div className="flex flex-wrap gap-2">
          <div className="segmented" role="group" aria-label="Period">{GRAINS.map((g) => <button key={g.value} type="button" aria-pressed={grain === g.value} onClick={() => { setGrain(g.value); setHover(null); }}>{g.label}</button>)}</div>
          <button type="button" className="pill-btn" onClick={exportCsv}><Download className="h-4 w-4" />Izvezi</button>
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-muted-foreground">Naplaćeno {PERIOD_TITLE[grain]}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3"><span className="text-5xl font-semibold tracking-tight tabular-nums md:text-6xl">{eur(cur.collected)}</span><span className="text-lg text-muted-foreground">od {eur(cur.collected + cur.expected)}</span></p>
          <div className="mt-4 flex flex-wrap gap-5 text-sm">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[var(--ink)]" />Naplaćeno</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-primary" />Očekivano</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border border-primary/30 bg-primary/15" />Dospeva</span>
          </div>
        </div>
        <div className="kpi-group grid grid-cols-3 rounded-3xl p-5 lg:w-[56%]">
          <Kpi label="Očekivano" value={eur(sum(upcoming))} hint={`${new Set(upcoming.map((i) => i.client_id)).size} klijenata`} tone="text-primary" />
          <Kpi label="Kasni" value={eur(sum(late))} hint={`${late.length} faktura`} tone="text-destructive" border />
          <Kpi label="Dana do naplate" value={daysNow ?? "—"} hint={daysDelta == null ? "prosek, 90 dana" : `${daysDelta > 0 ? "+" : ""}${daysDelta} vs prethodnih 90`} tone={daysDelta != null && daysDelta > 0 ? "text-destructive" : "text-success"} border />
        </div>
      </div>

      <div className="relative mt-14 h-64 pl-14 sm:h-72" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <div key={i} className="absolute left-0 right-0 flex items-center" style={{ top: `${(i / 4) * 100}%` }}>
            <span className="w-14 -translate-y-1/2 pr-2 text-sm text-muted-foreground tabular-nums">{compact(t)}</span>
            <span className={`h-px flex-1 -translate-y-1/2 ${i === 4 ? "bg-border" : "border-t border-dashed border-border"}`} />
          </div>
        ))}
        <div className="absolute inset-y-0 left-14 right-0 flex items-end gap-1.5 sm:gap-3">
          {buckets.map((b, i) => {
            const total = b.collected + b.expected;
            const h = (total / max) * 100;
            const active = i === shown;
            return (
              <button key={b.label} type="button" className="bar-col relative flex h-full flex-1 flex-col justify-end rounded-t-xl" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} aria-label={`${b.label}: ${eur(b.collected)} naplaćeno, ${eur(b.expected)} očekivano`}>
                {b.isCurrent && <span className="absolute inset-x-[-4px] bottom-0 top-[10%] rounded-t-xl bg-primary/[0.07]" />}
                {active && total > 0 && <span className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs font-medium text-white shadow-lg sm:text-sm" style={{ bottom: `${h}%` }}>{tipText}</span>}
                <span className="relative mx-auto flex w-full max-w-16 flex-col overflow-hidden rounded-t-lg" style={{ height: `${h}%` }}>
                  {b.past ? <span className="flex-1 bg-[oklch(0.9_0.006_260)]" /> : <>
                    {b.expected > 0 && <span className={b.isCurrent ? "bg-primary" : "bg-primary/15"} style={{ height: `${(b.expected / total) * 100}%`, minHeight: 4 }} />}
                    {b.collected > 0 && <span className="flex-1 border-t-2 border-white/60 bg-gradient-to-b from-[oklch(0.33_0.012_265)] to-[var(--ink)]" />}
                  </>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="ml-14 mt-3 flex gap-1.5 sm:gap-3">
        {buckets.map((b, i) => <span key={b.label} className={`flex-1 truncate text-center text-xs sm:text-sm ${i === current ? "font-semibold" : "text-muted-foreground"} ${(current - i) % 2 !== 0 ? "max-sm:invisible" : ""}`}>{b.label}</span>)}
      </div>

      <div className="mt-8 grid gap-6 border-t pt-7 xl:grid-cols-[minmax(0,1fr)_360px]">
        <OpenInvoices invoices={invoices} clients={clients} todayIso={todayIso} />
        <ReminderDraft invoices={late} clients={clients} todayIso={todayIso} />
      </div>
    </section>
  );
}

function Kpi({ label, value, hint, tone, border }: { label: string; value: React.ReactNode; hint: string; tone: string; border?: boolean }) {
  return <div className={`min-w-0 px-2 sm:px-5 ${border ? "border-l border-[oklch(0.88_0.008_260)]" : ""}`}>
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="mt-2 truncate text-xl font-semibold tabular-nums sm:text-[1.75rem]">{value}</p>
    <p className={`mt-1 text-xs sm:text-sm ${tone}`}>{hint}</p>
  </div>;
}

const AVATAR_TONES = ["bg-[oklch(0.93_0.04_260)] text-[oklch(0.45_0.15_260)]", "bg-[oklch(0.93_0.05_30)] text-[oklch(0.5_0.14_30)]", "bg-[oklch(0.93_0.05_150)] text-[oklch(0.45_0.12_150)]", "bg-[oklch(0.94_0.05_85)] text-[oklch(0.5_0.12_70)]", "bg-[oklch(0.93_0.05_320)] text-[oklch(0.48_0.15_320)]"];
export function ClientAvatar({ name }: { name: string }) {
  const tone = AVATAR_TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${tone}`}>{initials}</span>;
}

function OpenInvoices({ invoices, clients, todayIso }: { invoices: Invoice[]; clients: Client[]; todayIso: string }) {
  const navigate = useNavigate();
  const [scope, setScope] = useState<"week" | "all">("week");
  const weekEnd = ymd(addWeeks(startOfWeek(parseISO(todayIso), { weekStartsOn: 1 }), 1));
  const open = invoices.filter((i) => i.status === "unpaid");
  const paidToday = invoices.filter((i) => i.status === "paid" && i.paid_date && day(i.paid_date) === todayIso);
  const rows = [...(scope === "all" ? open : open.filter((i) => !i.due_date || day(i.due_date) < weekEnd)), ...paidToday]
    .sort((a, b) => (a.status === "paid" ? 1 : 0) - (b.status === "paid" ? 1 : 0) || (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const client = (id: string | null) => clients.find((c) => c.id === id);

  return <div className="min-w-0">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-medium">Otvorene fakture <span className="ml-1 font-normal text-muted-foreground">{rows.length} od {open.length}</span></h2>
      <div className="segmented" role="group" aria-label="Prikaz faktura">
        <button type="button" aria-pressed={scope === "week"} onClick={() => setScope("week")}>Ova nedelja</button>
        <button type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")}>Sve</button>
      </div>
    </div>
    {rows.length === 0 ? <p className="rounded-2xl bg-secondary px-5 py-10 text-center text-sm text-muted-foreground">Nema otvorenih faktura za ovaj period. <Link to="/fakture" className="text-primary">Sve fakture</Link></p> :
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] whitespace-nowrap text-[15px]">
        <thead><tr className="text-left text-sm text-muted-foreground [&>th]:bg-secondary [&>th]:px-4 [&>th]:py-3 [&>th]:font-normal">
          <th className="rounded-l-xl">Klijent</th><th>Faktura</th><th className="text-right">Iznos</th><th>Rok</th><th className="rounded-r-xl">Status</th>
        </tr></thead>
        <tbody>
          {rows.map((i) => {
            const c = client(i.client_id);
            const lateDays = i.status === "unpaid" && i.due_date ? differenceInCalendarDays(parseISO(todayIso), parseISO(day(i.due_date))) : 0;
            return <tr key={i.id} className="cursor-pointer border-b last:border-0 hover:bg-accent/50" onClick={() => c ? navigate({ to: "/klijenti/$id", params: { id: c.id } }) : navigate({ to: "/fakture" })}>
              <td className="px-4 py-3"><span className="flex items-center gap-3 font-medium"><ClientAvatar name={c?.name ?? "—"} />{c?.name ?? "Bez klijenta"}</span></td>
              <td className="px-4 py-3 text-muted-foreground">{i.invoice_number ?? "—"}</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums">{eur(i.amount)}{i.currency !== "EUR" && <span className="ml-1 text-xs font-normal text-muted-foreground">{i.currency}</span>}</td>
              <td className={`px-4 py-3 ${lateDays > 0 ? "text-destructive" : "text-muted-foreground"}`}>{i.status === "paid" ? "Plaćeno danas" : lateDays > 0 ? `kasni ${lateDays} ${lateDays === 1 ? "dan" : "dana"}` : i.due_date ? format(parseISO(day(i.due_date)), "EEE, d. MMM", { locale: srLatn }) : "bez roka"}</td>
              <td className="px-4 py-3">{i.status === "paid" ? <Status dot="bg-success" label="Plaćeno" /> : lateDays > 0 ? <span className="inline-flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-1 text-sm text-destructive"><span className="h-1.5 w-1.5 rounded-full bg-destructive" />Kasni</span> : <Status dot="bg-primary" label="Čeka" />}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>}
  </div>;
}

function Status({ dot, label }: { dot: string; label: string }) {
  return <span className="inline-flex items-center gap-2 px-3 py-1 text-sm"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</span>;
}

function ReminderDraft({ invoices, clients, todayIso }: { invoices: Invoice[]; clients: Client[]; todayIso: string }) {
  const [idx, setIdx] = useState(0);
  const [tone, setTone] = useState<"warm" | "firm">("warm");
  const [copied, setCopied] = useState(false);
  const list = [...invoices].sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  const inv = list[Math.min(idx, list.length - 1)];

  if (!inv) return <div className="rounded-3xl bg-secondary p-5">
    <h2 className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-primary" />Podsetnik za naplatu</h2>
    <p className="mt-6 rounded-2xl bg-card px-5 py-8 text-center text-sm text-muted-foreground">Nijedna faktura ne kasni. Svaka čast!</p>
  </div>;

  const c = clients.find((x) => x.id === inv.client_id);
  const lateDays = differenceInCalendarDays(parseISO(todayIso), parseISO(day(inv.due_date!)));
  const greet = c?.contact_name?.split(" ")[0] ?? "";
  const num = inv.invoice_number ? `fakturu ${inv.invoice_number}` : "poslednju fakturu";
  const amount = eur(inv.amount);
  const half = eur(Number(inv.amount) / 2);
  const message = tone === "warm"
    ? `Zdravo${greet ? ` ${greet}` : ""}, samo kratak podsetnik za ${num} (${amount}). Ako vam više odgovara, možemo da podelimo na dva dela: ${half} sada, a ostatak za dve nedelje. Hvala!`
    : `Zdravo${greet ? ` ${greet}` : ""}, ${num} na ${amount} kasni ${lateDays} dana. Molim vas da je izmirite do kraja ove nedelje kako bismo nastavili rad na kampanjama bez prekida.`;
  const copy = async () => { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const mail = c?.email ? `mailto:${c.email}?subject=${encodeURIComponent(`Podsetnik: ${inv.invoice_number ?? "faktura"}`)}&body=${encodeURIComponent(message)}` : null;

  return <div className="rounded-3xl bg-secondary p-2">
    <div className="flex items-center justify-between px-3 py-2.5">
      <h2 className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-primary" />Podsetnik za naplatu</h2>
      <div className="flex items-center gap-1 text-sm text-muted-foreground">
        {list.length > 1 && <button type="button" className="rounded-full px-2 hover:bg-card" aria-label="Prethodni" onClick={() => setIdx((idx - 1 + list.length) % list.length)}>‹</button>}
        <span className="tabular-nums">{Math.min(idx, list.length - 1) + 1} od {list.length}</span>
        {list.length > 1 && <button type="button" className="rounded-full px-2 hover:bg-card" aria-label="Sledeći" onClick={() => setIdx((idx + 1) % list.length)}>›</button>}
      </div>
    </div>
    <div className="rounded-[1.25rem] bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><ClientAvatar name={c?.name ?? "—"} /><div className="min-w-0"><p className="truncate font-medium">{c?.name ?? "Bez klijenta"}</p><p className="text-sm text-muted-foreground">{inv.invoice_number ?? "Faktura"} · {amount}</p></div></div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs text-white"><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.7_0.18_27)]" />kasni {lateDays} d</span>
      </div>
      <p className="mt-4 rounded-2xl bg-secondary px-4 py-3 text-[15px] leading-relaxed">{message}</p>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Rok plaćanja</dt><dd className="font-medium">{format(parseISO(day(inv.due_date!)), "d. MMM yyyy", { locale: srLatn })}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Poslednji kontakt</dt><dd className="font-medium">{c?.last_contact_date ? format(parseISO(day(c.last_contact_date)), "d. MMM", { locale: srLatn }) : "—"}</dd></div>
      </dl>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="segmented" role="group" aria-label="Ton poruke">
          <button type="button" aria-pressed={tone === "warm"} onClick={() => setTone("warm")}>Blago</button>
          <button type="button" aria-pressed={tone === "firm"} onClick={() => setTone("firm")}>Odlučno</button>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={copy} className="pill-btn" aria-label="Kopiraj poruku">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button>
          {mail ? <a href={mail} className="flex h-10 items-center gap-2 rounded-full bg-[var(--ink)] px-4 text-sm font-medium text-white shadow-lg hover:opacity-90"><Mail className="h-4 w-4" />Pošalji mejl</a>
            : <button type="button" onClick={copy} className="flex h-10 items-center gap-2 rounded-full bg-[var(--ink)] px-4 text-sm font-medium text-white shadow-lg hover:opacity-90"><Copy className="h-4 w-4" />Kopiraj</button>}
        </div>
      </div>
    </div>
  </div>;
}
