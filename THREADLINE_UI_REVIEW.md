# Threadline dashboard and interface review

## Dashboard implementation and local performance

The office dashboard puts sample follow-ups first and keeps production tracking beside them on large screens. On phones the production summary comes immediately after samples. The Samples filter includes holds, required production samples, reviews, buyer follow-ups, revisions and work due within seven days. It is a subset of the sample register. Buyer and revision counts link to their corresponding register filters.

The queue opens on approvals for authorized price reviewers with review work. Leaders with blockers see those first. Office managers otherwise see the combined queue, and staff with sample work see the Samples filter. Individual and team scopes still come from server permissions. The five-row preview can expand. Production staff see counts of assigned jobs with and without holds, including sample release holds. Buyers can filter shared production orders by delivery urgency.

### Measurements from the same workstation

| Page | Warm response median | First contentful paint median | Decoded initial script bytes |
| --- | --- | --- | --- |
| Costing | 112 → 78 ms | 472 → 360 ms | 590,227 → 590,311 |
| Dashboard | 178 → 155 ms | 468 → 400 ms | 751,664 → 628,943 |

These are local production builds using disposable databases with 120 demonstration orders and 24 samples. The costing list was empty. The response measurement reads the full HTML body over loopback, with seven runs after warmup. The browser measurement uses three runs after warmup in headless Chrome at 440 CSS pixels, with extensions and HTTP cache disabled. Script bytes come from the Resource Timing entries for Next.js scripts when the page reaches complete. They are not compressed transfer sizes. The phone viewport does not simulate a slower mobile CPU or cellular network. These figures do not predict a Lighthouse score or production latency.

The timing harness is in `scripts/verify-pages.mjs` and `scripts/visual-review.mjs`. Use the disposable test runner with a fresh isolated production build and the flags `--visual verify-<build-id> --owner-only --timings --measure-only`. The earlier coverage matrix below is a record of the broader UI review.

## Recommended dashboard direction

The first screen should answer “What needs my attention, and what do I do next?” Keep the task queue ahead of charts. Give every row a reference, an action and a deadline where one exists. The same work can appear in several filters, so those counts should never be added together. The Samples count on the dashboard covers work that needs attention. Sample tracking is the full register.

| Audience | First decision | Supporting information |
| --- | --- | --- |
| Owner and managing director | Which delivery, hold or review needs intervention? | Office workload, overdue orders and dispatch performance. Keep subscription administration separate. |
| Marketing head | Which price, sample or delivery needs escalation? | Office priorities and workload by employee. |
| Team leader or manager with a team | Who needs help today? | Workload for led teams and the individual milestones behind it. |
| Senior merchandiser, merchandiser and assistant | Which assigned sample, buyer reply or milestone is due? | Revision number, current status and next deadline. Use the order or sample link for details. |
| Production staff | Which assigned style can move forward? | Units ready at the selected stage, units already recorded and holds. |
| Buyer | Which shared order or quotation needs attention? | Delivery status and progress broken down by style. |

This is a design recommendation. Job titles alone do not grant access. Team assignments, work grants and existing approval policies remain authoritative.

### Why this approach

- [Microsoft’s dashboard design guidance](https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards-design-tips) recommends starting with the audience’s decisions and making important information visible at a glance. Keep reporting secondary to daily work. Use bars for comparing quantities and trends for change over time.
- [Duluth Trading’s sample workflow, documented by its PLM vendor](https://www.centricsoftware.com/success-stories/duluth), illustrates the importance of a single record of sample receipt and outstanding work. This vendor case study illustrates a workflow. It does not establish expected results for Threadline. Threadline’s sample queue should distinguish buyer feedback, revisions, holds and deadlines.
- [Microsoft’s production floor interface](https://learn.microsoft.com/en-us/dynamics365/supply-chain/production-control/production-floor-execution-use) uses a touch-oriented job list and direct progress entry. Keep the floor view focused on the assigned job and quantities.
- [W3C’s modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) covers keyboard focus and Escape. [Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) and [minimum target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) provide checks for narrow layouts and touch controls. A data matrix may need its own horizontal scroll area. The page containing it should fit the screen.

## Changes reviewed

- Dashboard filters now include samples. Milestone names, sample states and the office, team or personal scope are visible in the task queue. See `src/components/DailyQueue.tsx` and `src/app/dashboard/WorkOverview.tsx`.
- `src/components/WorkspaceDialog.tsx` uses the browser’s modal dialog behavior for focus and Escape. It is used for merchandising workflows, invitation, progress entry, yarn stock, sample actions and order milestones. Phone section selectors keep the current costing, merchandising, sample or order section visible. Screen CSS limits tall panels and stacks fields on phones.
- Order size rows can shrink. Invoice actions and items wrap. Inquiry headers, assignment controls and the buyer discussion field fit narrower screens. Sample and order details prioritize human-readable references.
- Costing displays a pending state when no valid conversion rate is available. A manually entered rate applies to the selected currency pair. An unavailable live service no longer silently supplies a fixed multiplier. Existing saved sheets were not recalculated.
- Non-owners who follow the supplier administration URL return to Operations before supplier data is requested.
- Sample turnaround is based on the recorded interval from the first revision to approval. Missing data displays N/A. A failed analytics request shows a retry action. Cancelled and superseded samples are omitted from active counts.

### Design checks for the next usability session

1. Ask a merchandiser to find the next sample that needs a revision, identify the style and show where they would record the change.
2. Ask a lead to identify a late team milestone and the responsible order. Check whether the task queue alone answers the question.
3. Ask a production employee to locate the next assigned job, check available units and enter a count on a real phone.
4. Ask a buyer to find the most recent progress for a shared style and start a supplier message.
5. Record completion without help, time to the first correct action and any wrong turns. Compare roles separately. Browser checks cannot establish ease of use with real staff.

## How to interpret this review

These browser runs use Chrome with 1440 × 950 and 390 × 844 CSS pixel viewports, an isolated production build, disposable PostgreSQL and synthetic records. The phone view is emulated. It does not exercise a real iOS keyboard or a real phone browser. The test compares page, form, button and heading widths, opens selected controls and records screenshots. Some controls are opened on desktop and the same open state is resized for the phone view. The matrix combines the latest available captures for each test account across successive builds. The final pass focuses on owner controls shared across roles. The landing page was reviewed separately and is excluded from the counts. A screenshot records the visible viewport, not every field below the fold. Representative screenshots were inspected manually.

The coverage table records visits, not permission grants or successful saves. Restricted records may deliberately return a missing-page screen. A redirect records the destination screen instead of the original form. External sign-in, email and invitation delivery, live exchange rates, payment changes, end-to-end redemption of one-time links, every possible nested dialog, destructive confirmations and every validation permutation are outside the verified browser coverage. No WCAG conformance claim is made. Functional workflow tests run separately from the screen inspections.

## Browser coverage by test account

The merchandising manager also leads a team. The peer and other-office accounts check work boundaries. The new user has no workspace. Public pages are listed under Owner because that browser visited them before signing in.

| Account | Route visits | Additional states | Dialog snapshots | Desktop captures | Phone captures | Overflow flags |
| --- | --- | --- | --- | --- | --- | --- |
| Owner | 53 | 55 | 72 | 108 | 108 | 0 |
| Director | 33 | 29 | 28 | 62 | 62 | 0 |
| Head | 33 | 29 | 28 | 62 | 62 | 0 |
| Manager | 33 | 19 | 26 | 52 | 52 | 0 |
| Lead | 33 | 12 | 24 | 45 | 45 | 0 |
| Senior | 33 | 18 | 22 | 51 | 51 | 0 |
| Merchant | 33 | 23 | 28 | 56 | 56 | 0 |
| Assistant | 33 | 15 | 16 | 48 | 48 | 0 |
| Peer | 33 | 8 | 14 | 41 | 41 | 0 |
| Other office | 34 | 8 | 14 | 42 | 42 | 0 |
| Floor | 1 | 0 | 0 | 1 | 1 | 0 |
| Buyer | 7 | 5 | 0 | 12 | 12 | 0 |
| New user | 1 | 2 | 0 | 3 | 3 | 0 |

A route visit counts the desktop and phone pair once. Additional states include tabs and forms. A dialog snapshot indicates an open overlay in that viewport. Multiple captures can show the same component.

### Routes and states

**V** means the browser captured the route at both widths. **R** means the destination path changed. **N** means a page-not-found screen, which can be an intentional access restriction. **P** means a partial capture. A dash means the state was not exercised for that account. A capture alone cannot verify a successful business transaction.

| Route or action | Owner | Director | Head | Manager | Lead | Senior | Merchant | Assistant | Peer | Other office | Floor | Buyer | New user |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `buyer-portal` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal / Quick stage breakdown by style` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/[id]` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/[id] / Styles & Specs (0)` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/[id] / Supplier Discussion (0)` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/[id] / Tech Packs & Files (0)` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/new` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/inquiries/new / Add Another Style` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer-portal/orders/[id]` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `buyer/onboarding` | – | – | – | – | – | – | – | – | – | – | – | V | – |
| `dashboard` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard / Log Progress` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/billing` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/billing/success` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/buyer-mode` | R | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/costing/[id]` | V | V | V | R | R | R | R | R | R | R | – | – | – |
| `dashboard/costing/[id] / Accessories` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / CMT & Embellishment` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / Convert to Invoice` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / Fabric Consumption` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / Miscellaneous` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / Pricing & Export` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id] / Yarn & Processing` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/costing/[id]/print` | V | V | V | R | R | R | R | R | R | R | – | – | – |
| `dashboard/costing/new` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/costing/new / Accessories` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/costing/new / CMT & Embellishment` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/costing/new / Fabric Consumption` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/costing/new / Miscellaneous` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/costing/new / Pricing & Export` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/costing/new / Yarn & Processing` | V | V | V | V | – | V | V | V | – | – | – | – | – |
| `dashboard/fabric` | R | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/inquiries` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/inquiries/[id]` | V | V | V | N | N | N | V | N | N | N | – | – | – |
| `dashboard/inquiries/[id] / Audit Timeline` | V | V | V | – | – | – | V | – | – | – | – | – | – |
| `dashboard/inquiries/[id] / Buyer Requirements & Specs (0)` | V | V | V | – | – | – | V | – | – | – | – | – | – |
| `dashboard/inquiries/[id] / Communications (0)` | V | V | V | – | – | – | V | – | – | – | – | – | – |
| `dashboard/inventory` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/inventory / Add Fabric` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/inventory / Add fabric` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/inventory?tab=yarn` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/inventory?tab=yarn / Add Yarn` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/invoices` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/invoices/[id]/edit` | V | V | V | N | N | N | N | N | N | N | – | – | – |
| `dashboard/invoices/[id]/edit / Add Item` | V | V | V | – | – | – | – | – | – | – | – | – | – |
| `dashboard/invoices/new` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/invoices/new / Add Item` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising / Generate T&A Schedule` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising/packing/[id]` | V | V | V | V | V | N | V | N | N | N | – | – | – |
| `dashboard/merchandising/packing/[id] / Download Report` | V | V | V | V | V | – | V | – | – | – | – | – | – |
| `dashboard/merchandising/packing/[id]/edit` | V | V | V | V | V | N | V | N | N | N | – | – | – |
| `dashboard/merchandising/packing/[id]/print` | V | V | V | V | V | N | V | N | N | N | – | – | – |
| `dashboard/merchandising/packing/new` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising/quotations/[id]` | V | V | V | V | V | R | V | R | R | R | – | – | – |
| `dashboard/merchandising?tab=audit` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=bom` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=bom / Calculate Style BOM` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=orders` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=orders / Detailed overview` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=orders / order-Activity` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-BOM & Material Indents` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-Docs & Tech Packs` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-Packing & CBM` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-Production Floor` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-Sample Lifecycle` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=orders / order-T&A Critical Path` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=packing` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=quote` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=quote / Create Quotation` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=quote / New Inquiry` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=sample` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=sample / Request Sample` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=sample / Sample 360` | V | V | V | V | V | V | V | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-+ Add Task` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Buyer Review / Decision` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Courier & Tracking` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Discussion Thread` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Hold` | V | V | V | V | V | V | V | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Internal QA Checklist` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Lifecycle Timeline` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-New Revision` | V | V | V | V | V | V | V | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-POM Specs Matrix` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Perform Internal Review` | – | – | – | – | – | – | V | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Revision Tree` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=sample / sample-Task Requests` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/merchandising?tab=ta` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/merchandising?tab=ta / Generate T&A Schedule` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/operations` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/operations/suppliers` | V | R | R | R | R | R | R | R | R | R | – | – | – |
| `dashboard/operations/suppliers / Add External Factory` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/operations/suppliers / Add External Order` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/orders` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/orders/[id]` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/orders/[id] / Delete` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/orders/[id] / Log Progress` | – | – | – | V | – | V | V | V | – | – | – | – | – |
| `dashboard/orders/[id]/edit` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/orders/new` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/ownership` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/progress` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/settings` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/settings / Edit role` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/settings / Invite Member` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/settings/notifications` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/settings/stages` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/settings/stages / Add Stage to Library` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `dashboard/shipments` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/teams` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `dashboard/teams?view=setup` | V | V | V | V | V | V | V | V | V | V | – | – | – |
| `forgot-password` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `invite-accept` | R | – | – | – | – | – | – | – | – | – | – | – | – |
| `invite-accepted` | R | – | – | – | – | – | – | – | – | – | – | – | – |
| `invite-check` | R | – | – | – | – | – | – | – | – | V | – | V | – |
| `onboarding` | R | – | – | – | – | – | – | – | – | – | – | – | V |
| `onboarding / buyer` | – | – | – | – | – | – | – | – | – | – | – | – | V |
| `onboarding / owner` | – | – | – | – | – | – | – | – | – | – | – | – | V |
| `production` | – | – | – | – | – | – | – | – | – | – | V | – | – |
| `reset-password` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `reset-password (form)` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `sign-in` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `sign-up` | V | – | – | – | – | – | – | – | – | – | – | – | – |
| `verify-email` | V | – | – | – | – | – | – | – | – | – | – | – | – |

