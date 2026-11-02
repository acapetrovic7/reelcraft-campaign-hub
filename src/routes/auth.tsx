import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Aperture } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Prijava — AdDesk CRM" },
      { name: "description", content: "Prijava u AdDesk, CRM za Meta Ads agenciju." },
      { property: "og:title", content: "Prijava — AdDesk CRM" },
      { property: "og:description", content: "Prijava u AdDesk, CRM za Meta Ads agenciju." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) { toast.error(error.message); return; }
      navigate({ to: "/pregled" });
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      setBusy(false);
      if (error) { toast.error(error.message); return; }
      toast.success("Proveri email i potvrdi nalog, pa se prijavi.");
      setMode("in");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border bg-card p-8">
        <div className="mb-6 flex items-center gap-2">
          <Aperture className="h-8 w-8 text-primary" />
          <span className="font-display text-xl font-bold">AdDesk</span>
        </div>
        <h1 className="text-2xl font-bold">{mode === "in" ? "Dobrodošao nazad" : "Napravi nalog"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">CRM za tvoju Meta Ads agenciju.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Lozinka</Label>
            <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === "in" ? "Prijavi se" : "Registruj se"}
          </Button>
        </form>
        <Button variant="ghost"
          className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
        >
          {mode === "in" ? "Nemaš nalog? Registruj se" : "Već imaš nalog? Prijavi se"}
        </Button>
      </div>
    </div>
  );
}
