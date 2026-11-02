import { useState, type ReactNode } from "react";
import type { Option } from "@/lib/crm";

type Props<T extends { id: string }> = {
  columns: Option[];
  items: T[];
  getColumn: (item: T) => string;
  onMove: (item: T, column: string) => void;
  renderCard: (item: T) => ReactNode;
};

export function Board<T extends { id: string }>({ columns, items, getColumn, onMove, renderCard }: Props<T>) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="flex gap-4 overflow-x-auto pb-4" aria-label="Faze">
      {columns.map((col) => {
        const colItems = items.filter((i) => getColumn(i) === col.value);
        return (
          <div
            key={col.value}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(col.value);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              const id = e.dataTransfer.getData("id");
              const item = items.find((i) => i.id === id);
              if (item && getColumn(item) !== col.value) onMove(item, col.value);
              setOver(null);
            }}
            className={`w-64 shrink-0 border-t p-2 pt-4 transition-colors ${over === col.value ? "border-primary bg-accent" : ""}`}
          >
            <div className="mb-3 flex items-center justify-between px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {col.label}
              <span className="rounded-md bg-secondary px-2 py-1 tabular-nums">{colItems.length}</span>
            </div>
            <div className="min-h-16 space-y-2">
              {colItems.map((i) => (
                <div
                  key={i.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("id", i.id)}
                  className="cursor-grab rounded-lg border bg-card p-4 text-sm transition-colors hover:border-primary/50 active:cursor-grabbing"
                >
                  {renderCard(i)}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
