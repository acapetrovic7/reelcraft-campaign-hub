import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Col<T> = { label: string; cell: (r: T) => ReactNode; right?: boolean };

export function DataTable<T extends { id: string }>({
  rows,
  cols,
  onEdit,
  onDelete,
  empty,
}: {
  rows: T[];
  cols: Col<T>[];
  onEdit: (r: T) => void;
  onDelete?: (r: T) => void;
  empty: string;
}) {
  if (rows.length === 0)
    return <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{empty}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-sm text-muted-foreground [&>th]:bg-secondary [&>th:first-child]:rounded-l-xl [&>th:last-child]:rounded-r-xl">
            {cols.map((c) => (
              <th key={c.label} className={`px-4 py-3 font-normal ${c.right ? "text-right" : ""}`}>{c.label}</th>
            ))}
            {onDelete && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => onEdit(r)} className="cursor-pointer border-b text-[15px] last:border-0 hover:bg-accent/50">
              {cols.map((c) => (
                <td key={c.label} className={`px-4 py-3 ${c.right ? "text-right tabular-nums" : ""}`}>{c.cell(r)}</td>
              ))}
              {onDelete && <td className="px-2 text-right">
                <Button variant="ghost" size="icon"
                  aria-label="Obriši"
                  className="p-2 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm("Obrisati?")) onDelete(r);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
