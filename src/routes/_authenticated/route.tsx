import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, Users, Clapperboard, Megaphone, Receipt, CheckSquare, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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
  { to: "/klijenti", label: "Klijenti", icon: Users },
  { to: "/kreative", label: "Kreative", icon: Clapperboard },
  { to: "/kampanje", label: "Kampanje", icon: Megaphone },
  { to: "/fakture", label: "Fakture", icon: Receipt },
  { to: "/zadaci", label: "Zadaci", icon: CheckSquare },
] as const;

function Shell() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="h-7 w-7 rounded-md bg-primary glow" />
          <span className="font-display text-lg font-bold">AdDesk</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-accent !text-primary font-medium" }}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
          className="hidden items-center gap-3 px-6 py-4 text-sm text-muted-foreground hover:text-foreground md:absolute md:bottom-2 md:flex"
        >
          <LogOut className="h-4 w-4" /> Odjava
        </button>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-10 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
