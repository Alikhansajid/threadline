# Phases 6 and 7 | Dashboard, ownership and release checks

**Release decision — hold for staging.** No migrations or production changes were made. No dependencies were installed or updated.

## Phase 6

| Person | Dashboard scope | Commercial authority |
| --- | --- | --- |
| Owner | Whole office | Assign standalone work. With teams enabled, price approval requires an MD or marketing head title. |
| MD or marketing head | Whole office, employee workload and pending reviews | Assign standalone work and approve prices |
| Team lead | Led teams plus direct assignments | Team leadership alone does not confer price approval or access to colleagues' standalone records |
| Merchandising manager | Direct assignments and any teams led | May review eligible assigned-order purchases requested by someone else |
| Other marketing staff and assistants | Direct assignments, personal priorities, link to explicit grants | Ordinary shared summaries stay separate from regular commercial queries |
| Production | Existing assigned floor work under /production | No office commercial dashboard |

See `src/lib/team-access.ts`, `src/lib/order-scope.ts` and `src/lib/operations.ts`. Explicit inspection, coordination and supplier reporting duties can surface in the queue without granting general order access. The inquiry, quotation, sample, milestone, purchase, shipment and supplier links take the employee to the existing workflow. The destination still checks permissions. General merchandising audit history is restricted to management.

### Reporting rules

- `src/app/dashboard/page.tsx:59`, `src/app/dashboard/WorkOverview.tsx:13` and `src/lib/dashboard-metrics.ts` derive the dashboard from the current office and order assignments. Workload groups active orders by responsible employee. Open pieces equal ordered pieces less dispatches. Counts include today and the following six UTC calendar days. Earlier deadlines count as overdue.
- On-time performance uses the latest shipment date for fully dispatched orders with positive matching totals. A partial shipment or final production stage cannot supply a completion date. Historical orders marked completed without matching dispatch evidence are counted separately and excluded from performance. An empty rate has no percentage. Lead time starts at order creation and has a one-day minimum.
- The upcoming deadlines card replaces the office inventory alert count on this dashboard. If dispatch data is unavailable, the page indicates that outstanding quantities assume no recorded shipments.
- The queue and workload are calculated on request. Test performance with a large office dataset before release.

### Commercial ownership

`prisma/schema.prisma:1739` and `prisma/migrations/20261225120000_commercial_ownership/migration.sql` add an owner linked to an office membership and exactly one record. Composite foreign keys keep both references in the same office. Uniqueness prevents two owners on a record. The one-record check is SQL-only and must survive future schema changes.

- Independent costing sheets, quotations, invoices and manual packing lists default to their creator. Linked documents follow parent access checks. A quotation linked only to a costing sheet follows that sheet. See `src/lib/commercial-scope.ts`, `src/lib/order-scope.ts:29` and the corresponding server actions.
- This supersedes the standalone visibility limitation in Phase 5. Unassigned history is management-only. Before the ownership table and team prerequisites are detected, ordinary employees cannot create or retrieve independent records. Management can still access legacy records. No creator was inferred for old data.
- Management can assign or transfer records under `/dashboard/ownership`. The server rechecks the current office, subscription, role, active successor, absence of parent links and expected prior owner. Transfer and audit entry share a serializable transaction in `src/app/actions/commercial-ownership.ts`. Employee handover includes these assignments in `src/app/actions/teams.ts:115–136`.

## Phase 7

### Verification

- Prisma schema validation and local client generation passed. The migration was generated offline and has not been exercised against PostgreSQL.
- TypeScript with `--noEmit --incremental false` passed. `node --test tests/access.test.mjs` passed 41 tests. These use isolated modules, simulated persistence and server-rendered markup. Coverage includes five dashboard roles, office and previous-owner checks, inactive successors, record scopes, partial and late shipment handling and UTC workload boundaries.
- Focused ESLint passed for the dashboard page, WorkOverview, ownership page and action, dashboard metrics, order and commercial scopes, team store, PDF download component, email helper and access tests. `git diff --check` passed.
- ESLint across `src` and `tests` failed with 674 errors and 371 warnings across 209 files scanned. 621 errors concern explicit any types. Other failures include React hook rules, unescaped JSX and the UTF-16 legacy file `src/components/InvoicePDF_old.tsx`. No rule was disabled.
- The final isolated production build passed with Next.js 16.2.9 and Turbopack. All 44 static pages were generated. This confirms compilation and page generation only.
- Build checks use isolated application copies, the existing dependencies, a closed local database endpoint and no project environment files. The initial Webpack run exposed an ESM import issue in both PDF screens. `src/components/PdfDownload.tsx` now provides a browser-only import for both.
- Page collection originally failed when importing the email provider without credentials. `src/lib/send-email.ts` now creates its client on demand and requires an acceptance ID for success. The provider response test is simulated. No email was sent.

### Outstanding release checks

1. Reconcile actual schema and migration history with `THREADLINE_AUDIT.md`. Historical migrations do not cover the entire application. Review prior phase prerequisites and test the SQL on a disposable staging copy. Check foreign keys, uniqueness, the one-record constraint and rollback from a backup.
2. Verify membership removal, simultaneous reassignment and edits, expired subscriptions, two-office isolation and stale sessions against PostgreSQL. Check old records before assigning them individually. Confirm no unintended visibility through direct links, exports or shared summaries.
3. In separate browser sessions, exercise each role from inquiry and price review through conversion, partial dispatch and completion. Compare totals and deadlines to known fixtures. Check buyer masking, shipment holds, links, mobile layout and downloaded invoice and costing PDFs.
4. Resolve remaining lint failures and repeat the release build with staging configuration. Verify billing webhooks, authentication providers, storage and notification delivery in staging. These external systems were not contacted for functional tests.
