# Threadline workspace review

## Before editing the application

I traced the pages, actions and schema against the existing audit, phase notes, access tests, PostgreSQL workflow and Chrome harness. The original audit predates the team, shipping and billing work. The current routes and authorization helpers take precedence.

| Person | Starting point and daily work | Limits to preserve |
|---|---|---|
| Owner | Office queue, team workloads, assignments, release, settings and billing | Price sign-off requires the designated title when teams are enabled |
| Managing director and marketing head | Office workload, commercial approvals, purchase reviews, quality and release | No owner billing privileges by title |
| Team leader | Led teams plus personal orders, assignments and escalations | Leadership alone grants no price approval |
| Merchandising manager | Personal orders and any teams led, eligible purchase requests | No self-review of purchases |
| Senior merchandiser, merchandiser and assistant | Assigned RFQs, samples, dates, order execution and follow-ups | Explicit shares and cover stay separate from the normal list |
| Inspector, coordinator, supplier reporter | Assigned inspection, release follow-up, dispatch or factory reporting | Additional duties can coexist without broader order rights |
| Production | Assigned output and quantities at /production | No commercial dashboard |
| Buyer | Submit RFQs, compare responses, accept or revise and monitor shared orders | No office notes or internal costing |

Purchasing, inventory and quality are capabilities under existing roles. They are not new login types. Sources include src/lib/order-scope.ts, team-access.ts, commercial-scope.ts, operations.ts, src/app/dashboard/layout.tsx, WorkOverview.tsx, scripts/test-workflow.mjs and prisma/schema.prisma.

## Friction and plan

1. SidebarNav offers 14 flat owner destinations and 10 marketing destinations. DashboardShell and MobileSidebar share this list. Keep daily destinations visible, group secondary commercial, operational and office links, and add a shared current-location cue.
2. WorkOverview sits below charts while CommandCenterAlerts fills the top of Merchandising. Bring the scoped queue first. Separate delays, due work and approvals. Retain the existing charts and archive as reports. Link to specific samples and milestones.
3. The order header links to the entire merchandising order list. The existing Order360Modal is accessible separately. Bring its capabilities into the order journey with a concise summary, direct links and a route back. Distinguish final-stage output from dispatch. Preserve actual inspection and release decisions.
4. Merchandising ignores orderId on tab changes. BOM starts with an empty, immutable order selection. Connect order context, prefill forms from authorized rows and keep an explicit way to leave the filter. Retain manual and inquiry-based quotation paths because their approvals differ.
5. Replace inconsistent browser prompts, improve responsive layout, labels and focus. Keep buyer, staff and floor surfaces separate.
6. Verify with fresh synthetic fixtures, browser journeys, access tests, type checks, lint and isolated build. Measure visible links and task steps separately from machine time. Do not infer human training time from automated tests.

No record conversion, schema change, provider changes or changes to calculations are planned. Parallel samples, materials, schedules, documents and shipments must remain independently reachable.


## Changes and preserved behavior

| Journey | Before | Updated workspace |
|---|---|---|
| Office navigation | Flat list of modules | My work, Orders, Buyer inquiries, Merchandising, Quality & dispatch, Teams & work. Operations groups production, purchasing, suppliers and authorized inventory. Commercial groups costing and invoices. Office groups owner settings, notification history and billing. Reports is a jump on My work. |
| Start of day | Charts before priorities and a second large alerts section in merchandising | Searchable Command Center first with Today, Late, Blocked and Approvals. Includes milestone blockers, delivery dates, samples, shortages, reviews and assigned shipment work. Office and team workload stays alongside it. Detailed merchandising alerts remain expandable. |
| Find a PO | Open Orders, focus search, enter PO, open result | Focus Find an order on My work, type PO, buyer or style and open the result. The search uses the signed-in order scope and buyer visibility. |
| Order detail | Assignment controls before style progress, generic link to a second list | Header, suggested next step, parallel activity links, dispatch balance, files and linked invoices. Assignments and access expand on demand. Detailed overview opens the existing modal for the selected order. Suggestions are links. They never change status. |
| Production vs dispatch | Final-stage output displayed as shipped in two places | Final-stage quantities labeled as production. The list uses the dashboard's dispatch calculation. Historical completion without matching dispatch records does not supply a dispatch date. The detailed readiness indicator awards its last 20 points only for completed final-stage output. It does not authorize release. |
| Commercial forms | Invoice requires finding the order again. BOM cannot select an order in its form. | Invoice, T&A, samples, packing and materials can take an authorized order. The BOM form can use a chosen style and its quantity. Single-style prefill avoids guessing a style on a multi-style order. Order creation and editing show required fields before secondary payment and delivery information. |
| Lists | Long order, inquiry, sample and merchandising lists | Ten results per page on Orders, both inquiry lists, samples, T&A, BOM and packing. Search across authorized records. Shipments starts with open work, with completed and all views and direct status links. |
| Decisions | Browser confirmation prompts in 15 places | In-app dialogs with operation labels, cancel focus and Escape. Existing custom dialogs remain. |
| Buyers and production | Separate portal and floor surface | Kept separate. Buyer inquiry review and pagination, production filters for jobs on hold and jobs without holds. No new authority. |

### Preservation checklist

- Routes, API handlers, integrations and historic data retained. Existing client pages and dialogs still own create/edit operations. No configured office seeded or migrated in this refactor.
- Authentication, billing, subscription pricing, costs, order quantities, inventory arithmetic, invoice calculation and commercial document generation unchanged.
- Team, floor, grant, commercial and buyer scopes retained. General merchandising audit data and its navigation are limited to management. Order progress relations request display fields for employee names.
- Quotation revisions, sample review and release, purchasing, production output, inspection holds, document checks, release and split shipments remain independent actions. The suggested action never executes these steps.
- Buyer sample feedback is recorded by authorized staff. A buyer's RFQ acceptance uses the separate buyer account. Neither flow was replaced.

### Measurement method

Counts refer to a fresh desktop landing view. A collapsed group counts as one visible control. Its hidden links do not count. Click counts include focusing search and opening a result, excluding keystrokes and any sign-in. A comparable PO workflow drops from three clicks to two. The old Order 360 link required finding the order again, then opening its modal. The new summary is present immediately on the order page. Detailed overview takes one link from there.

The PO timing uses the same synthetic owner and TL-DEMO-097 on a local production build. It starts on the loaded dashboard and ends when the order route and PO text are present. It includes the old screen's navigation, debounce and a 200 ms input-ready wait. It excludes sign-in, human reading, decision time and network conditions outside this machine. This is a smoke measurement, not a controlled speed benchmark. No human comprehension time was measured.


| Metric | Before | After |
|---|---:|---:|
| Owner navigation | 14 | 9 |
| MD, marketing head, team lead, manager, senior, merchandiser, assistant and general marketing navigation | 10 | 8 |
| PO lookup clicks | 3 | 2 |
| PO lookup elapsed on this machine | 1,207 ms | 520 ms in the first run and 470 ms in the final run |
| Selecting the same PO again to start an invoice from an order | 1 | 0 |
| Manually copying code, name and pieces to start a single-style BOM | 3 fields | 0 fields |

The initial navigation counts come from the old menu structure. The updated counts were checked in Chrome. Floor and buyer have their own navigation and are excluded from these counts. Secondary destinations can take an extra click to expand. Form counts describe the steps removed when source data exists. The employee still reviews the values.

### Evidence and verification

- Navigation and daily work live in src/components/SidebarNav.tsx, src/app/dashboard/page.tsx and DailyQueue.tsx. Order context starts at src/app/dashboard/orders/[id]/page.tsx. MerchandisingClient and the invoice form consume the selected order. Shared pagination uses useResultPage.tsx. The confirmation helper is src/lib/confirm-action.ts.
- scripts/test-postgres.mjs ran the production build against isolated PostgreSQL. Fresh deployment and repeat deployment, the 52-table upgrade, preserved records, rollback, integrity checks and synthetic backup restore passed. The 63-table schema required no UX migration.
- Authenticated HTTP checks passed across 12 accounts including 45 additional page requests. Scope tests covered management, team, personal, explicit viewer, production, buyer and separate office access. Invitation roles, combined leadership and competing transfers passed.
- scripts/test-workflow.mjs exercised inquiry assignment, pricing approval, external buyer acceptance, PO conversion and duplicate prevention. It covered purchase approval and staged receipt, sample revision and repeat review, output, packing, a QC hold, document checks, release and partial dispatch. This verifies the underlying workflows separately from the browser interactions.
- Chrome passed with zero reported browser errors on 12 synthetic accounts at 1440, 820 and 390 pixels. The fixture included 120 orders, 99 dispatches, 24 schedules and 24 sample requests. Checks included chart animation and reduced motion, archive debounce and pagination, merchandising tabs, order context, invoice and material defaults, schedule navigation, shipment filtering and production holds. The local review gallery contains 57 screenshots.
- Production build, TypeScript, ESLint across src, scripts and tests with zero warnings, 56 of 56 access and regression tests, and git diff whitespace checks passed.

### Scope and remaining work

Shared navigation, Command Center and the main order path have browser coverage. Module and accessibility work is partial. Standalone costing, invoice, settings and buyer dialogs still have some individual form conventions. The browser suite does not submit every form in every role, test assistive technology or exercise live providers. The inquiry list screenshot shows an empty state. The RFQ decision itself was exercised in the workflow suite. Client-side pagination limits what is displayed, not the number of authorized rows loaded. A human usability study is still needed to measure understanding and training time.

No blocking business decision was needed. The existing policy keeps inventory administration with the owner and external sample feedback recorded by staff. Giving buyers direct sample sign-off or expanding inventory permissions would require a separate authorization decision. Nothing was deployed.
