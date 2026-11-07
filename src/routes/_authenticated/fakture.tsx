import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/PageHeader";
import { DataTable } from "@/components/DataTable";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { invoiceFields } from "@/lib/fields";
import { INVOICE_STATUSES, belgradeToday, eur, fmtDate, isOverdue, labelOf, useRemove, useRows, useBillRetainers } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/fakture")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Fakture — AdDesk CRM" },
      { name: "description", content: "Praćenje faktura, retainera i plaćanja klijenata." },
      { property: "og:title", content: "Fakture — AdDesk CRM" },
      { property: "og:description", content: "Praćenje faktura, retainera i plaćanja klijenata." },
    ],
  }),
  component: Invoices,
});

function Invoices() {
  const { data = [] } = useRows("invoices");
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("invoices");
  const billing = useBillRetainers();
  const dlg = useDialog();
  const sum = (s: string) => data.filter((i) => i.status === s).reduce((a, i) => a + Number(i.amount), 0);
  const overdue = data.filter((i) => i.status === "unpaid" && isOverdue(i.due_date));

  return (
    <div>
      <PageHeader
        title="Fakture"
        subtitle="Retaineri i naplata."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" disabled={billing.isPending} onClick={() => billing.mutate()}>Fakturiši retainere za ovaj mesec</Button>
            <Button onClick={() => dlg.create()}><Plus className="h-4 w-4" /> Nova faktura</Button>
          </div>
        }
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Neplaćeno" value={eur(sum("unpaid"))} />
        <Stat label="Kasni" value={eur(overdue.reduce((a, i) => a + Number(i.amount), 0))} hint={`${overdue.length} faktura`} />
        <Stat label="Naplaćeno" value={eur(sum("paid"))} />
      </div>
      <DataTable
        rows={data}
        empty="Još nema faktura."
        onEdit={dlg.edit}
        onDelete={(r) => remove.mutate(r.id)}
        cols={[
          { label: "Opis", cell: (r) => <span className="font-medium">{r.description}</span> },
          { label: "Klijent", cell: (r) => clients.find((c) => c.id === r.client_id)?.name ?? "Dopuniti klijenta" },
          { label: "Rok", cell: (r) => <span className={r.status === "unpaid" && isOverdue(r.due_date) ? "text-destructive" : ""}>{fmtDate(r.due_date)}</span> },
          {
            label: "Status",
            cell: (r) =>
              r.status === "unpaid" ? (
                <Button variant="outline" size="sm"
                  onClick={(e) => { e.stopPropagation(); dlg.edit({ ...r, status: "paid", paid_date: belgradeToday() }); }}
                >
                  Označi plaćeno
                </Button>
              ) : (
                <span className={r.status === "paid" ? "text-success" : "text-muted-foreground"}>{labelOf(INVOICE_STATUSES, r.status)}</span>
              ),
          },
          { label: "Iznos", right: true, cell: (r) => eur(r.amount) },
        ]}
      />
      <RecordDialog table="invoices" title="faktura" fields={invoiceFields} {...dlg} />
    </div>
  );
}
