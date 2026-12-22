import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, Users, Clapperboard, Megaphone, Receipt, CheckSquare, LogOut, Aperture, CalendarDays, UserRoundPlus, Mail, Menu, Target, Search, Bell, ChevronsUpDown, X } from "lucide-react";
import { isExistingClient } from "@/lib/agency";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { belgradeToday, eur, isOverdue, useRows } from "@/lib/crm";
import { contractedRetainers } from "@/lib/operations";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Shell,
});

const NAV = [
  { to: "/pregled", label: "Pregled", icon: LayoutDashboard },
  { to: "/kalendar", label: "Kalendar", icon: CalendarDays },
  { to: "/prospekti", label: "Prospekti", icon: Target },
  { to: "/leadovi", label: "Leadovi", icon: UserRoundPlus },
  { to: "/pipeline", label: "Mejl pipeline", icon: Mail },
  { to: "/klijenti", label: "Klijenti", icon: Users },
  { to: "/kreative", label: "Kreative", icon: Clapperboard },
  { to: "/kampanje", label: "Kampanje", icon: Megaphone },
  { to: "/fakture", label: "Fakture", icon: Receipt },
  { to: "/zadaci", label: "Zadaci", icon: CheckSquare },
] as const;

const MONTHS = ["Januar", "Februar", "Mart", "April", "Maj", "Jun", "Jul", "Avgust", "Septembar", "Oktobar", "Novembar", "Decembar"];

function Shell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [email, setEmail] = useState("");
  const clients = useRows("clients").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const creatives = useRows("creatives").data ?? [];
  const invoices = useRows("invoices").data ?? [];

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setSearchOpen((o) => !o); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const mailPipeline = useRows("email_pipeline").data ?? [];
  const live = clients.filter((c) => !c.archived);
  const activeClients = live.filter((c) => isExistingClient(c.stage));
  const counts: Record<string, number> = {
    "/klijenti": activeClients.length,
    "/prospekti": live.filter((c) => c.stage === "prospect").length,
    "/leadovi": live.filter((c) => !isExistingClient(c.stage) && c.stage !== "prospect" && c.stage !== "lost").length,
    "/zadaci": tasks.filter((t) => !t.done).length,
    "/pipeline": mailPipeline.filter((e) => !e.dismissed && (e.status === "hot" || e.status === "form")).length,
  };
  const today = belgradeToday();
  const queues = [
    { label: "Na odobrenju", to: "/kreative", dot: "bg-primary", n: creatives.filter((c) => c.production_status === "review").length },
    { label: "Kasni zadaci", to: "/zadaci", dot: "bg-destructive", n: tasks.filter((t) => !t.done && isOverdue(t.due_date)).length },
    { label: "Dospele fakture", to: "/fakture", dot: "bg-destructive", n: invoices.filter((i) => i.status === "unpaid" && isOverdue(i.due_date)).length },
    { label: "Kontakt danas", to: "/leadovi", dot: "bg-muted-foreground/50", n: live.filter((c) => c.next_contact_date && c.next_contact_date.slice(0, 10) <= today && !isExistingClient(c.stage) && c.stage !== "lost").length },
  ] as const;

  const month = today.slice(0, 7);
  const collected = invoices.filter((i) => i.status === "paid" && (i.paid_date ?? i.created_at).slice(0, 7) === month).reduce((s, i) => s + Number(i.amount), 0);
  const target = contractedRetainers(clients);
  const pct = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 0;
  const current = NAV.find((n) => pathname.startsWith(n.to));
  const overdueAlerts = queues[1].n + queues[2].n;
  const initial = (email[0] ?? "A").toUpperCase();
  const signOut = async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); };
  const go = (to: string) => { setSearchOpen(false); navigate({ to }); };

  return (
    <div className="min-h-screen md:p-6 lg:p-8">
      <div className="app-frame flex min-h-screen flex-col md:min-h-[calc(100vh-3rem)] md:flex-row md:rounded-[2rem] md:p-2.5 lg:min-h-[calc(100vh-4rem)]">
        <aside className="z-10 flex shrink-0 flex-col text-sidebar-foreground md:w-[268px] md:px-3 md:py-4">
          <div className="flex items-center justify-between px-4 py-4 md:px-2 md:pb-5 md:pt-1">
            <Link to="/pregled" className="flex items-center gap-2">
              <Aperture className="h-6 w-6" strokeWidth={2.4} />
              <span className="text-xl font-semibold tracking-tight">AdDesk</span>
            </Link>
            <Button variant="ghost" size="icon" className="md:hidden" aria-expanded={menuOpen} aria-label="Meni" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</Button>
          </div>

          <div className={`${menuOpen ? "flex" : "hidden"} min-h-0 flex-1 flex-col px-3 pb-4 md:flex md:px-0 md:pb-0`}>
            <Link to="/klijenti" onClick={() => setMenuOpen(false)} className="soft-card flex items-center justify-between rounded-2xl px-4 py-3">
              <div className="min-w-0"><p className="truncate font-medium">CopyPaste Media</p><p className="text-sm text-muted-foreground">EUR · {activeClients.length} aktivnih klijenata</p></div>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>

            <nav aria-label="Glavna navigacija" className="mt-5 flex flex-col gap-0.5">
              {NAV.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent"
                  activeProps={{ className: "nav-active font-medium" }}>
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  {label}
                  {counts[to] !== undefined && counts[to] > 0 && <span className="ml-auto text-sm tabular-nums text-muted-foreground">{counts[to]}</span>}
                </Link>
              ))}
            </nav>

            <p className="mb-2 mt-6 px-4 text-sm text-muted-foreground">Redovi</p>
            <div className="flex flex-col gap-0.5">
              {queues.map((q) => (
                <Link key={q.label} to={q.to} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-2xl px-4 py-2 text-[15px] hover:bg-sidebar-accent">
                  <span className={`h-2 w-2 rounded-full ${q.dot}`} />{q.label}<span className="ml-auto text-sm tabular-nums text-muted-foreground">{q.n}</span>
                </Link>
              ))}
            </div>

            <div className="mt-auto pt-6">
              <div className="soft-card rounded-2xl px-4 py-4">
                <div className="flex justify-between text-sm text-muted-foreground"><span>Naplata · {MONTHS[Number(month.slice(5)) - 1]}</span><span className="tabular-nums">{pct}%</span></div>
                <p className="mt-2 text-lg font-semibold tabular-nums">{eur(collected)} <span className="font-normal text-muted-foreground">/ {eur(target)}</span></p>
                <div className="mt-3 h-1.5 rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="mt-3 flex items-center gap-3 px-2 py-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent font-medium text-accent-foreground">{initial}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{email || "Moj nalog"}</p><p className="text-xs text-muted-foreground">Vlasnik agencije</p></div>
                <Button variant="ghost" size="icon" aria-label="Odjava" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        </aside>

        <div className="app-panel min-w-0 flex-1 rounded-t-[1.5rem] md:rounded-[1.6rem]">
          <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-5 md:px-8 md:pt-6">
            <div className="flex items-center gap-2 text-[15px]"><span className="text-muted-foreground">CopyPaste Media</span><span className="text-muted-foreground/60">/</span><span className="font-medium">{current?.label ?? "Klijent"}</span></div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSearchOpen(true)} className="flex h-11 items-center gap-2.5 rounded-full border bg-background pl-4 pr-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary sm:w-[300px]">
                <Search className="h-4 w-4" /><span className="hidden sm:inline">Pretraži klijente</span>
                <kbd className="ml-auto hidden rounded-full border bg-card px-2.5 py-1 text-xs sm:inline">⌘K</kbd>
              </button>
              <Link to="/zadaci" aria-label={`Obaveštenja: ${overdueAlerts}`} className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-secondary">
                <Bell className="h-5 w-5" />{overdueAlerts > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />}
              </Link>
              <span className="hidden h-11 w-11 items-center justify-center rounded-full bg-accent font-medium text-accent-foreground sm:flex">{initial}</span>
            </div>
          </header>
          <main className="workspace-content w-full px-4 pb-8 pt-4 md:px-8"><Outlet /></main>
        </div>
      </div>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder="Klijent, lead ili stranica…" />
        <CommandList>
          <CommandEmpty>Nema rezultata.</CommandEmpty>
          <CommandGroup heading="Klijenti i leadovi">
            {live.slice(0, 50).map((c) => (
              <CommandItem key={c.id} value={`${c.name} ${c.contact_name ?? ""}`} onSelect={() => { setSearchOpen(false); navigate({ to: "/klijenti/$id", params: { id: c.id } }); }}>
                <Users className="h-4 w-4" />{c.name}<span className="ml-auto text-xs text-muted-foreground">{c.contact_name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Stranice">
            {NAV.map((n) => <CommandItem key={n.to} value={n.label} onSelect={() => go(n.to)}><n.icon className="h-4 w-4" />{n.label}</CommandItem>)}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
