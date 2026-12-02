import { useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, Users, Clapperboard, Megaphone, Receipt, CheckSquare, LogOut, Aperture, ChevronRight, CalendarDays, UserRoundPlus, Menu, Target } from "lucide-react";
import { isExistingClient } from "@/lib/agency";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useRows } from "@/lib/crm";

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
  { to: "/klijenti", label: "Klijenti", icon: Users },
  { to: "/kreative", label: "Kreative", icon: Clapperboard },
  { to: "/kampanje", label: "Kampanje", icon: Megaphone },
  { to: "/fakture", label: "Fakture", icon: Receipt },
  { to: "/zadaci", label: "Zadaci", icon: CheckSquare },
] as const;

function Shell() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const clients = useRows("clients").data ?? [];
  const tasks = useRows("tasks").data ?? [];
  const counts: Record<string, number> = { "/klijenti": clients.filter((c) => !c.archived && isExistingClient(c.stage)).length, "/prospekti": clients.filter((c) => !c.archived && c.stage === "prospect").length, "/leadovi": clients.filter((c) => !c.archived && !isExistingClient(c.stage) && c.stage !== "prospect" && c.stage !== "lost").length, "/zadaci": tasks.filter((t) => !t.done).length };
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="z-10 flex shrink-0 flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen md:w-[254px] md:border-b-0 md:border-r">
        <Link to="/pregled" className="flex items-center gap-3 border-b px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-secondary"><Aperture className="h-6 w-6 text-primary" /></div>
          <div><span className="font-display text-base font-bold">CopyPaste Media</span><p className="mt-0.5 text-xs text-sidebar-foreground/85">AdDesk CRM</p></div>
        </Link>
        <div className="hidden px-6 pb-3 pt-7 text-xs text-sidebar-foreground/85 md:block">RADNI PROSTOR</div>
        <Button variant="ghost" className="mx-3 my-2 justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:hidden" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu /> Meni</Button>
        <nav aria-label="Glavna navigacija" className={`${menuOpen ? "flex" : "hidden"} flex-col gap-1 px-3 py-3 md:flex md:py-0`}>
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              className="flex shrink-0 items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "glass-nav-active border-sidebar-border text-sidebar-foreground font-medium" }}
            >
              <Icon className="h-4 w-4" />
              {label}
              {counts[to] !== undefined && <span className="ml-auto hidden rounded-md bg-sidebar-foreground/20 px-1.5 text-xs tabular-nums text-sidebar-foreground md:block">{counts[to]}</span>}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border p-4 md:block">
          <div className="mb-4 flex items-center gap-3 px-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border border-sidebar-border bg-sidebar-accent text-sm font-medium text-sidebar-foreground">A</span><div><p className="text-sm">Moj radni prostor</p><p className="mt-1 text-xs text-sidebar-foreground/85">AdDesk · Agencija</p></div></div>
          <Button variant="ghost" className="w-full justify-start text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}><LogOut /> Odjava</Button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 md:p-3 md:pl-0"><div className="sakani-panel">
        <header className="glass-bar flex h-14 items-center justify-between gap-3 px-4 md:px-8">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Aperture className="h-4 w-4" /><span>Radni prostor</span><ChevronRight className="h-3 w-3" /><span className="text-foreground">Agencija</span></div>
          <span className="hidden text-xs text-muted-foreground md:block">Klijenti. Kreative. Rezultati.</span>
          <Button variant="ghost" size="icon" aria-label="Odjava" className="md:hidden" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}><LogOut /></Button>
        </header>
        <main className="workspace-content mx-auto w-full max-w-[1220px] px-4 py-6 md:px-8 md:py-7"><Outlet /></main></div>
      </div>
    </div>
  );
}
