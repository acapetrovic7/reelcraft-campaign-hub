import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useRows, useSave, type Option, type TableName } from "@/lib/crm";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "time" | "textarea" | "select" | "client" | "campaign";
  options?: Option[];
  required?: boolean;
  half?: boolean;
  /** Prazan broj se čuva kao null umesto 0. */
  nullable?: boolean;
};

type Props = {
  table: TableName;
  title: string;
  fields: Field[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial?: (Record<string, unknown> & { id?: string | undefined }) | undefined;
  /** Vrednosti koje se uvek upisuju (npr. client_id) bez polja u formi. */
  fixed?: Record<string, unknown>;
};

export function RecordDialog({ table, title, fields, open, onOpenChange, initial, fixed }: Props) {
  const save = useSave(table);
  const clients = useRows("clients");
  const campaigns = useRows("campaigns");
  const [values, setValues] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (open) {
      const v: Record<string, unknown> = {};
      for (const f of fields) {
        v[f.name] = initial?.[f.name] ?? (f.type === "select" ? f.options?.[0]?.value : "");
      }
      setValues(v);
    }
  }, [open, initial, fields]);

  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      const v = values[f.name];
      if (f.type === "number") out[f.name] = v === "" || v == null ? (f.nullable ? null : 0) : Number(v);
      else out[f.name] = v === "" ? null : v;
    }
    if (fixed) Object.assign(out, fixed);
    if (table === "calendar_events" && String(out["end_time"]) <= String(out["start_time"])) {
      toast.error("Završetak mora biti posle početka.");
      return;
    }
    if ((table === "campaigns" || table === "invoices") && !initial?.id && !out["client_id"]) { toast.error("Izaberite klijenta."); return; }
    if (table === "invoices" && out["status"] === "paid" && !out["paid_date"]) { toast.error("Unesite datum naplate."); return; }
    if (table === "creatives" && out["result_status"] === "winner" && !String(out["winner_reason"] ?? "").trim()) { toast.error("Unesite razlog za Winner."); return; }
    if (table === "campaign_reports" && String(out["period_from"]) > String(out["period_to"])) { toast.error("Početak perioda mora biti pre završetka."); return; }
    if (table === "tasks") out["done"] = out["status"] === "done";
    try {
      await save.mutateAsync({ id: initial?.id, values: out });
    } catch {
      return;
    }
    toast.success("Sačuvano");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">{initial?.id ? `Izmeni: ${title}` : `Novo: ${title}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-4">
          {fields.map((f) => {
            let input: ReactNode;
            const val = (values[f.name] ?? "") as string;
            if (f.type === "textarea")
              input = <Textarea id={f.name} value={val} onChange={(e) => set(f.name, e.target.value)} rows={3} />;
            else if (f.type === "select" || f.type === "client" || f.type === "campaign") {
              const opts =
                f.type === "client"
                  ? (clients.data ?? []).filter((c) => !c.archived || c.id === val).map((c) => ({ value: c.id, label: c.name }))
                  : f.type === "campaign" ? (campaigns.data ?? []).filter((c) => !values["client_id"] || c.client_id === values["client_id"]).map((c) => ({ value: c.id, label: c.name }))
                  : (f.options ?? []);
              input = (
                <select
                  id={f.name}
                  value={val}
                  required={f.name === "client_id" && initial?.id ? false : f.required}
                  onChange={(e) => set(f.name, e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {(f.type === "client" || f.type === "campaign") && <option value="">— izaberite —</option>}
                  {opts.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              );
            } else
              input = (
                <Input
                  id={f.name}
                  type={f.type ?? "text"}
                  step={f.type === "number" ? "any" : undefined}
                  required={f.name === "client_id" && initial?.id ? false : f.required}
                  value={val}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              );
            return (
              <div key={f.name} className={f.half ? "col-span-1 space-y-1.5" : "col-span-2 space-y-1.5"}>
                <Label htmlFor={f.name}>{f.label}</Label>
                {input}
              </div>
            );
          })}
          <DialogFooter className="col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Otkaži
            </Button>
            <Button type="submit" disabled={save.isPending}>
              Sačuvaj
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function useDialog<T extends Record<string, unknown>>() {
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState<(T & { id?: string }) | undefined>();
  return {
    open,
    initial,
    onOpenChange: setOpen,
    create: (defaults?: Partial<T>) => {
      setInitial(defaults as T);
      setOpen(true);
    },
    edit: (row: T & { id: string }) => {
      setInitial(row);
      setOpen(true);
    },
  };
}
