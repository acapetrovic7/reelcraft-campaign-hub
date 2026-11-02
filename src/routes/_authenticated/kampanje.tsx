import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { DataTable } from "@/components/DataTable";
import { RecordDialog, useDialog } from "@/components/RecordDialog";
import { campaignFields } from "@/lib/fields";
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_STATUSES, campaignMetrics, eur, labelOf, useRemove, useRows } from "@/lib/crm";

export const Route = createFileRoute("/_authenticated/kampanje")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Kampanje — AdDesk CRM" },
      { name: "description", content: "Meta Ads kampanje sa ROAS, CPL i CPA po klijentu." },
      { property: "og:title", content: "Kampanje — AdDesk CRM" },
      { property: "og:description", content: "Meta Ads kampanje sa ROAS, CPL i CPA po klijentu." },
    ],
  }),
  component: Campaigns,
});

function Campaigns() {
  const { data = [] } = useRows("campaigns");
  const clients = useRows("clients").data ?? [];
  const remove = useRemove("campaigns");
  const dlg = useDialog();
  return (
    <div>
      <PageHeader
        title="Kampanje"
        subtitle="Meta Ads rezultati po klijentu."
        action={<Button onClick={() => dlg.create()}><Plus className="h-4 w-4" /> Nova kampanja</Button>}
      />
      <DataTable
        rows={data}
        empty="Još nema kampanja."
        onEdit={dlg.edit}
        onDelete={(r) => remove.mutate(r.id)}
        cols={[
          { label: "Kampanja", cell: (r) => <span className="font-medium">{r.name}</span> },
          { label: "Klijent", cell: (r) => clients.find((c) => c.id === r.client_id)?.name ?? "—" },
          { label: "Cilj", cell: (r) => labelOf(CAMPAIGN_OBJECTIVES, r.objective) },
          { label: "Status", cell: (r) => labelOf(CAMPAIGN_STATUSES, r.status) },
          { label: "Potrošeno", right: true, cell: (r) => eur(r.spend) },
          { label: "ROAS", right: true, cell: (r) => { const m = campaignMetrics(r).roas; return m != null ? <span className="text-primary">{m.toFixed(2)}x</span> : "—"; } },
          { label: "CPA", right: true, cell: (r) => { const m = campaignMetrics(r).cpa; return m != null ? eur(m) : "—"; } },
          { label: "CPL", right: true, cell: (r) => { const m = campaignMetrics(r).cpl; return m != null ? eur(m) : "—"; } },
        ]}
      />
      <RecordDialog table="campaigns" title="kampanja" fields={campaignFields} {...dlg} />
    </div>
  );
}
