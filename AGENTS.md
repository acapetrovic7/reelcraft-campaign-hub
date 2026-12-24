<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- CRM data: browser client + RLS own-rows policies; generic RecordDialog/field configs in src/lib/fields.ts drive all forms.
- Keep persisted package IDs stable when offers change; update labels, prices and trigger quotas together to preserve deployed-app and database compatibility.
- Adapt external visual templates into the existing TanStack routes and Cloud data layer, never replace the runtime or production data for a presentation change.
- Visual system: light blue gradient backdrop (WorkspaceBackground, pure CSS), white app panel, shared tokens/utilities in styles.css (.app-frame, .app-panel, .soft-card, .segmented, .pill-btn, --ink).
- Leads and existing clients share CRM records and are separated by stage through agency helpers, preserving relationships when a lead converts.
- Calendar events use own-row browser CRUD; task/creative deadlines are derived from source records to prevent duplicate scheduling data.
- Collected revenue is grouped from paid invoices by paid_date; a database trigger maintains payment dates, with created_at fallback for legacy invoices whose payment date is unknown.
- Operational filters and report aggregation use shared browser-safe helpers; reports include only fully contained periods and never incorporate legacy campaign totals.
- Monthly retainer creation calls the existing transactional billing RPC, never client-side invoice loops, to preserve concurrency-safe deduplication.
- Creative winners are a filtered view of existing creative records using result_status, preserving one source of truth without duplicate library data.
- Invoice PDFs are generated in the browser (src/lib/invoice-pdf.ts, jsPDF) with Inter TTF from public/fonts embedded so Serbian diacritics render; line items live in invoices.items (JSON) and amount stores the total incl. VAT.
- Client portal: public route /portal/$token talks only to /api/portal/$token, which uses the service-role client and must scope every query to the client found by portal_token (portal_enabled, not archived). Approval decisions only set approval_status; the DB trigger moves production status.
- Monthly client report figures are computed by src/lib/report.ts (shared by CRM and portal); only the written summary/next steps/published flag are stored in client_months.
