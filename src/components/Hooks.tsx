import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bot, Copy, Loader2, Sparkles, Trophy, Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BUSINESS_TYPES, CREATIVE_KINDS, HOOK_TYPES, eur, labelOf, useSave, type Row } from "@/lib/crm";
import { buildBrief, fillHook, hookTemplatesFor } from "@/lib/briefs";
import type { AiScript } from "@/lib/ai-script";
import { supabase } from "@/integrations/supabase/client";

type Creative = Row<"creatives">;
type Client = Row<"clients">;
const field = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const copy = async (text: string) => { await navigator.clipboard.writeText(text); toast.success("Kopirano"); };

/** Rangiranje: Winner prvo, pa najbolji ROAS, pa najniži CPA. */
function score(c: Creative) {
  return (c.result_status === "winner" ? 1e6 : c.result_status === "meets" ? 1e5 : 0) + Number(c.test_roas ?? 0) * 100 - (c.test_cpa != null ? Math.min(Number(c.test_cpa), 999) : 999) / 10;
}

export function HooksView({ creatives, clients, clientFilter, onUse }: { creatives: Creative[]; clients: Client[]; clientFilter: string; onUse: (v: { hook: string; hookType: string; clientId: string }) => void }) {
  const [hookType, setHookType] = useState("");
  const selected = clients.find((c) => c.id === clientFilter);
  const [business, setBusiness] = useState(selected?.business_type ?? "");
  useEffect(() => { if (selected) setBusiness(selected.business_type); }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const clientOf = (id: string | null) => clients.find((c) => c.id === id);

  const proven = useMemo(() => creatives
    .filter((c) => !c.is_template && c.hook?.trim())
    .filter((c) => !hookType || c.hook_type === hookType)
    .filter((c) => !business || clientOf(c.client_id)?.business_type === business)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 30), [creatives, hookType, business, clients]); // eslint-disable-line react-hooks/exhaustive-deps
  const templates = hookTemplatesFor(business, hookType);

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <select aria-label="Tip hooka" value={hookType} onChange={(e) => setHookType(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi tipovi hooka</option>
          {HOOK_TYPES.filter((h) => h.value).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
        </select>
        <select aria-label="Vrsta biznisa" value={business} onChange={(e) => setBusiness(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Svi biznisi</option>
          {BUSINESS_TYPES.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <section>
          <h2 className="mb-1 text-lg font-medium">Tvoji hookovi <span className="font-normal text-muted-foreground">{proven.length}</span></h2>
          <p className="mb-4 text-sm text-muted-foreground">Iz tvojih kreativa, poređani po rezultatu: Winner, pa ROAS, pa CPA.</p>
          {proven.length === 0 ? <p className="rounded-2xl bg-secondary px-5 py-8 text-center text-sm text-muted-foreground">Još nema hookova sa ovim filterom. Upiši hook i test metrike na kreativama i ovde će se rangirati.</p> : (
            <ul className="space-y-2">{proven.map((c) => (
              <li key={c.id} className="rounded-2xl border p-4">
                <p className="text-[15px]">„{c.hook}“</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {c.result_status === "winner" && <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-warning"><Trophy className="h-3 w-3" />Winner</span>}
                  {c.hook_type && <span className="rounded-full bg-secondary px-2 py-0.5">{labelOf(HOOK_TYPES, c.hook_type)}</span>}
                  <span>{clientOf(c.client_id)?.name ?? "—"}</span>
                  {c.test_roas != null && <span className="tabular-nums">ROAS {Number(c.test_roas).toFixed(2)}x</span>}
                  {c.test_cpa != null && <span className="tabular-nums">CPA {eur(c.test_cpa)}</span>}
                  {c.hook_rate != null && <span className="tabular-nums">hook rate {c.hook_rate}%</span>}
                  <span className="ml-auto flex gap-1">
                    <Button size="sm" variant="ghost" className="h-7 px-2" aria-label="Kopiraj hook" onClick={() => copy(c.hook ?? "")}><Copy className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="secondary" className="h-7 rounded-full px-3 text-xs" onClick={() => onUse({ hook: c.hook ?? "", hookType: c.hook_type ?? "", clientId: clientFilter })}><Wand2 className="h-3.5 w-3.5" />Iskoristi</Button>
                  </span>
                </div>
              </li>
            ))}</ul>
          )}
        </section>

        <section>
          <h2 className="mb-1 text-lg font-medium">Šabloni <span className="font-normal text-muted-foreground">{templates.length}</span></h2>
          <p className="mb-4 text-sm text-muted-foreground">{selected ? `Popunjeno podacima za ${selected.name}. Ono u [zagradama] dopuni.` : "Izaberi klijenta gore da se šabloni popune njegovim proizvodom i publikom."}</p>
          <ul className="space-y-2">{templates.map((t, i) => {
            const text = fillHook(t.text, { product: selected?.product, audience: selected?.segment, problem: selected?.angle });
            return (
              <li key={i} className="flex items-start gap-3 rounded-2xl bg-secondary p-4">
                <span className="min-w-0 flex-1"><span className="text-[15px]">{text}</span><span className="mt-1 block text-xs text-muted-foreground">{labelOf(HOOK_TYPES, t.type)}</span></span>
                <Button size="sm" variant="ghost" className="h-7 px-2" aria-label="Kopiraj šablon" onClick={() => copy(text)}><Copy className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="secondary" className="h-7 rounded-full bg-card px-3 text-xs" onClick={() => onUse({ hook: text, hookType: t.type, clientId: clientFilter })}><Wand2 className="h-3.5 w-3.5" />Iskoristi</Button>
              </li>
            );
          })}</ul>
        </section>
      </div>
    </div>
  );
}

export type BriefStart = { hook?: string; hookType?: string; clientId?: string } | undefined;

export function BriefDialog({ open, onOpenChange, start, clients, creatives }: { open: boolean; onOpenChange: (o: boolean) => void; start: BriefStart; clients: Client[]; creatives: Creative[] }) {
  const save = useSave("creatives");
  const [clientId, setClientId] = useState("");
  const [kind, setKind] = useState("vsl");
  const [hookType, setHookType] = useState("");
  const [hook, setHook] = useState("");
  const [audience, setAudience] = useState("");
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState("");
  const [offer, setOffer] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [ai, setAi] = useState<AiScript | null>(null);
  const [writing, setWriting] = useState(false);
  const client = clients.find((c) => c.id === clientId);

  useEffect(() => {
    if (!open) return;
    setClientId(start?.clientId ?? "");
    setHook(start?.hook ?? "");
    setHookType(start?.hookType ?? "");
    setKind("vsl"); setResult(""); setOffer(""); setTitle(""); setNotes(""); setAi(null);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAudience(client?.segment ?? ""); setProblem(client?.angle ?? ""); }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const references = useMemo(() => creatives
    .filter((c) => !c.is_template && c.result_status === "winner" && (c.client_id === clientId || (!!client && clients.find((x) => x.id === c.client_id)?.business_type === client.business_type)))
    .filter((c) => !hookType || c.hook_type === hookType)
    .sort((a, b) => (a.client_id === clientId ? -1 : 0) - (b.client_id === clientId ? -1 : 0) || score(b) - score(a))
    .slice(0, 3)
    .map((c) => ({ title: c.title, hook: c.hook, reason: c.winner_reason })), [creatives, clientId, hookType, client, clients]);
  const suggestions = client ? hookTemplatesFor(client.business_type, hookType).slice(0, 4).map((t) => fillHook(t.text, { product: client.product, audience, problem, result, offer })) : [];

  const base = client ? buildBrief({ client, kind, hookType, hook, offer, audience, problem, result, references }) : null;
  const out = base && ai ? { brief: base.brief, script: ai.script, cta: ai.cta } : base;

  const writeWithAi = async () => {
    if (!client) { toast.error("Izaberite klijenta."); return; }
    setWriting(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/ai/script", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ clientId: client.id, kind, hookType, hook, audience, problem, result, offer, notes }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body.error ?? "AI trenutno ne radi."); return; }
      setAi(body as AiScript);
      if (!title.trim() && body.title) setTitle(body.title);
      toast.success("Skripta je napisana");
    } catch {
      toast.error("Nema veze sa serverom.");
    } finally {
      setWriting(false);
    }
  };

  const create = async () => {
    if (!client || !out) { toast.error("Izaberite klijenta."); return; }
    const name = title.trim() || `${labelOf(CREATIVE_KINDS, kind)} · ${(hook || labelOf(HOOK_TYPES, hookType) || "novi ugao").slice(0, 42)}`;
    try {
      await save.mutateAsync({ values: { title: name, client_id: client.id, kind, hook_type: hookType || null, hook: hook || null, brief: out.brief, script: out.script, cta: out.cta, production_status: "script", status: "script" } });
    } catch { return; }
    toast.success("Kreativa je napravljena u koloni Scenario");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" />Brief za novu kreativu</DialogTitle></DialogHeader>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-3 self-start">
            <div className="col-span-2"><Label htmlFor="br-client">Klijent</Label><select id="br-client" className={field} value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">— izaberite —</option>{clients.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><Label htmlFor="br-kind">Format</Label><select id="br-kind" className={field} value={kind} onChange={(e) => setKind(e.target.value)}>{CREATIVE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
            <div><Label htmlFor="br-type">Tip hooka</Label><select id="br-type" className={field} value={hookType} onChange={(e) => setHookType(e.target.value)}>{HOOK_TYPES.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}</select></div>
            <div className="col-span-2"><Label htmlFor="br-hook">Hook</Label><Textarea id="br-hook" rows={2} value={hook} onChange={(e) => setHook(e.target.value)} placeholder="Prva rečenica koja zaustavlja skrol" />
              {suggestions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{suggestions.map((s) => <button key={s} type="button" onClick={() => setHook(s)} className="rounded-full bg-secondary px-3 py-1 text-left text-xs hover:bg-accent">{s}</button>)}</div>}
            </div>
            <div className="col-span-2"><Label htmlFor="br-aud">Publika</Label><Input id="br-aud" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="npr. žene 25–45 koje imaju problem sa suvom kožom" /></div>
            <div className="col-span-2"><Label htmlFor="br-prob">Problem / ugao</Label><Input id="br-prob" value={problem} onChange={(e) => setProblem(e.target.value)} /></div>
            <div><Label htmlFor="br-res">Dokaz / rezultat</Label><Input id="br-res" value={result} onChange={(e) => setResult(e.target.value)} placeholder="npr. 4.8★ od 1.200 kupaca" /></div>
            <div><Label htmlFor="br-off">Ponuda</Label><Input id="br-off" value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="npr. -20% + besplatna dostava" /></div>
            <div className="col-span-2"><Label htmlFor="br-notes">Napomene za AI (opciono)</Label><Textarea id="br-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="npr. snima vlasnica salona, opušten ton, pomeni besplatne konsultacije" /></div>
            <div className="col-span-2"><Label htmlFor="br-title">Naziv kreative (opciono)</Label><Input id="br-title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          </div>
          <div className="space-y-3">
            {!out ? <p className="rounded-2xl bg-secondary px-5 py-16 text-center text-sm text-muted-foreground">Izaberi klijenta da vidiš brief.</p> : <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-primary/5 p-3">
                <p className="text-sm">{ai ? "AI je napisao skriptu. Možeš da menjaš polja i napišeš ponovo." : "Neka AI napiše celu skriptu po ovim podacima."}</p>
                <Button size="sm" variant={ai ? "outline" : "default"} disabled={writing} onClick={writeWithAi}>{writing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}{writing ? "Piše…" : ai ? "Napiši ponovo" : "Napiši sa AI"}</Button>
              </div>
              {ai && ai.hooks.length > 0 && (
                <div className="rounded-2xl bg-secondary p-4">
                  <h3 className="mb-2 text-sm font-medium">AI hookovi <span className="font-normal text-muted-foreground">· klikni da ga staviš kao hook</span></h3>
                  <div className="flex flex-wrap gap-1.5">{ai.hooks.map((h) => <button key={h.text} type="button" onClick={() => setHook(h.text)} aria-pressed={hook === h.text} className="rounded-full bg-background px-3 py-1 text-left text-xs hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"><span className="opacity-60">{h.type}:</span> {h.text}</button>)}</div>
                </div>
              )}
              <Block title="Brief" text={out.brief} />
              <Block title={ai ? "Skripta (AI)" : "Kostur skripte"} text={out.script} />
              <Block title="CTA" text={out.cta} />
              {ai?.notes && <Block title="Zašto ovaj ugao" text={ai.notes} />}
            </>}
          </div>
        </div>
        <DialogFooter className="gap-2">
          {out && <Button variant="ghost" onClick={() => copy(`${out.brief}\n\n${out.script}\n\nCTA: ${out.cta}`)}><Copy className="h-4 w-4" />Kopiraj sve</Button>}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Otkaži</Button>
          <Button disabled={!client || save.isPending} onClick={create}><Wand2 className="h-4 w-4" />Napravi kreativu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return <div className="rounded-2xl bg-secondary p-4"><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-medium">{title}</h3><button type="button" aria-label={`Kopiraj ${title}`} onClick={() => copy(text)} className="text-muted-foreground hover:text-foreground"><Copy className="h-3.5 w-3.5" /></button></div><pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{text}</pre></div>;
}
