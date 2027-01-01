# Threadline application audit

Working tree at Git HEAD `dad1f15` · 24 December 2026 · read-only application review

## Executive assessment

Threadline already models a marketing office as one organization with many individual employee memberships and one subscription. Three gaps materially affect that model. The invitation flow cannot provision the marketing role, the product quotes $199/month instead of the supplied $200/month, and the server applies office entitlement and role checks unevenly. Actual amounts charged are unknown.

A manual order has the most complete path to factory tracking. A buyer inquiry and a merchandising quotation can each produce a PO, but neither gives that PO a production pipeline. Inquiry attachments are uploaded, yet both detail screens request them from the wrong table. Supplier-private information is included in the buyer list response. Independent offices can generate identical globally unique quotation and packing numbers. These findings affect real operations even if the dashboard renders normally.

**Assessment** — substantial working application with broken handoffs and inconsistent data boundaries. A clean TypeScript result does not establish tenant isolation, financial accuracy or deployability. No finding here asserts that a production incident occurred.

## Scope and coverage checklist

- [x] **1 · Repository.** 697 tracked files plus local additions. Reviewed the working copy, including pre-existing edits to schema, order detail, packing, merchandising and invoices, plus untracked packing pages/components and currency files. They are included in findings and may differ from HEAD.
- [x] **2 · Routes and views.** Parsed 183 TypeScript/TSX files across src, about 57,700 lines. Indexed all 45 pages, eight API handlers, 60 files under components, colocated clients, layouts, loading/error states, proxy, auth, helpers and types. Appendix A lists the files, call sites and rendered dependencies.
- [x] **3 · Actions and permissions.** Indexed 164 exported functions in the 25 action files and onboarding actions. Appendix B distinguishes direct calls from delegation. Reviewed the control flow behind the principal business paths and checked suspected disconnected handlers against their consumers.
- [x] **4 · Persistence.** Reviewed all 52 models and 16 enums, navigation and scalar fields, declared indexes and foreign keys. Appendix C contains the complete schema index. Compared with the checked-in migration.
- [x] **5 · Cross-module review.** Traced identity, office, buyer, factory, inquiry, quotation, production, sampling, planning, material, packing, invoicing, activity and payment flows. Checked statuses, quantities, identifiers and file delivery.
- [x] **6 · Checks.** Ran local TypeScript and ESLint without writes. No test suite found. Results and limitations below.

**Method and limits.** Static source analysis and targeted manual reading, with TypeScript syntax-tree traversal for full source coverage. Coverage means a file was indexed and its role traced where applicable. It does not mean every branch or visual state was exercised. No live app, authentication attempts, network transactions, database queries, migrations, storage writes, build, dependency installation or external delivery. Environment files and uploaded contents were excluded. The prior audit, root planning documents 01–07, README and implementation notes are contextual artifacts, not proof of functionality. No business additions are proposed.

**Status key.** Fully implemented means the stated narrow path has a source-to-result chain. Partially implemented means meaningful behavior exists with a material gap. UI only means presentation without the advertised operation. Backend only means logic exists with no working screen path identified. Broken means code contradicts or prevents the stated outcome. Unverified means source alone cannot settle it. Each table row groups subfeatures that share a status. Runtime behavior remains unverified even for complete source paths.

**Evidence notation.** Paths are relative to the repository. A/ means `src/app/actions/`, D/ means `src/app/dashboard/`, B/ means `src/app/buyer-portal/`, C/ means `src/components/`, L/ means `src/lib/`. Page directories refer to page.tsx. Lines refer to the audited working copy.

## Architecture and dependencies

```mermaid
flowchart TD
  Web[Browser] --> Proxy[Next proxy and Auth.js session]
  Proxy --> Public[Landing and account routes]
  Proxy --> Office[Dashboard server layout]
  Proxy --> Buyer[Buyer portal pages]
  Office --> Shell[DashboardShell and subscription gate]
  Shell --> Clients[Interactive clients]
  Buyer --> Clients
  Clients --> Actions[Server actions]
  Web --> API[API route handlers]
  Office --> ORM[Prisma and pg adapter]
  Buyer --> ORM
  API --> ORM
  Actions --> ORM
  ORM --> DB[(PostgreSQL)]
  API --> Files[R2 or local uploads]
  Actions --> Files
  Actions --> Mail[Resend and password reset transport]
  Actions --> LS[Lemon Squeezy checkout]
  LS --> API
  Clients --> Local[SheetJS import, React PDF and browser print]
```

- Next.js 16 App Router and React 19, strict TypeScript, Tailwind and client animation libraries. See package.json:5–65, tsconfig.json:1–33, src/app/layout.tsx:1–72, src/app/globals.css and next.config.ts:5–27. The public site composes its own animated sections. The dashboard uses server reads plus interactive clients, SWR for workspace/inquiry data, action calls and revalidation. There is no separate business API service in this tree.
- L/prisma.ts:1–49 constructs a pg adapter with a development client refresh proxy. Server pages call Prisma directly in addition to actions. L/auth-helpers.ts:5–46 loads an active membership and subscription, but a caller still chooses its own scope, role and entitlement checks. No uniform tenant filter is installed there.
- Root config includes package lock, PostCSS, ESLint, component config, Prisma config and Vercel deployment metadata. public has 488 tracked assets including 480 sequence frames and one uploads entry. No inspection of private upload contents. src also contains CSS and two icon assets. .next and node_modules are generated/dependency trees, excluded from feature counts. No tracked application implementation found in scratch or scripts.
- **Broken · migration reproducibility.** prisma/migrations/20260617144848_init/migration.sql:14–119 defines nine tables, including legacy BuyerInvite and OrderStageHistory. Only seven names overlap current models. The SQL omits 45 current tables, including User, OrderLineItem, StageProgressLog, InvoiceRecord and the merchandising families. Installation generates a client and the production script deploys recorded migrations (package.json:10–11). That history cannot recreate the current application schema. The live database may have been maintained separately. check-db.ts:11–100 contains DDL and migrate-roles.ts:8–11 and migrate-roles-pg.js:11–14 contain UPDATE statements. These were not run.

## Identity, modes and office boundaries

```mermaid
flowchart LR
  Login[Credentials or Google] --> JWT[JWT plus database membership selection]
  JWT --> Check[Invite check]
  Check -->|Existing staff| Dash[Office dashboard]
  Check -->|Buyer profile| Portal[Buyer portal]
  Check -->|Pending invite| Accept[Accept or decline]
  Accept -->|Staff| Member[Upsert membership] --> Dash
  Accept -->|Buyer| Share[Buyer profile and order access] --> Portal
  Check -->|New user| Setup[Onboarding]
  Setup -->|Office| Owner[Owner, trial and stage library] --> Dash
  Setup -->|Buyer| Portal
  Dash -->|Owner toggle| Portal
  Dash -->|Another active membership| JWT
```

|Feature|Status|Verified behavior and evidence|
|---|---|---|
|Landing, product walkthrough, calls to action|Fully implemented|src/app/page.tsx:390–640 composes preloader, scroll imagery, workflow, audience, features, inquiry and dual-mode demos, pricing and footer. Section anchors resolve in C/landing/WorkflowSection.tsx:43, FeatureShowcase.tsx:338, PricingSection.tsx:50 and src/app/page.tsx:519,599.|
|Live-looking landing counters, chat, spreadsheet, preview|UI only|Simulations at src/app/page.tsx:47,104,390,428 and C/landing/DashboardPreview.tsx:52. No operational telemetry there.|
|Credential registration and sign-in|Fully implemented|A/user.ts:24–60 validates, normalizes email, checks duplicates and hashes with bcrypt. src/auth.ts:9–65 validates credentials, excludes deleted users and compares the stored hash. Both forms invoke authentication, see Appendix A.|
|Email verification screen|UI only|src/app/verify-email/page.tsx:4–23 gives sign-in instructions. No verification issue/consume path or challenge found. User.emailVerified, twoFactorEnabled and EmailVerificationToken exist at schema:64–65,137. Second-factor enforcement is Unverified. Only a schema field was found.|
|Google first-time account creation|Unverified|src/auth.ts:29–37 enables Google and email linking. Installed @auth/core/lib/utils/providers.js:81–83 maps name/image, callback/handle-login.js:260 passes the profile, @auth/prisma-adapter/index.js:5 forwards it. schema:57–68 has firstName, lastName and imageUrl instead. Likely adapter incompatibility for new profiles. No provider login attempted.|
|Reset request, token and password replacement|Fully implemented|A/user.ts:152–175,184–225,256–288 uses a one-hour hashed token, used/expiry checks and a transaction for password and consumption. Delivery is unverified.|
|Profile, photo and password changes|Partially implemented|D/settings/SettingsClient.tsx:272 and A/user.ts:66–145. Account binding is incomplete, see F1.|
|Workspace selection and office creation|Fully implemented|C/WorkspaceSwitcher.tsx:31–67, src/auth.ts:69–132, src/app/onboarding/actions.ts:73–140. Requested office is resolved against active memberships with oldest-active fallback. Existing ownership returns the existing office. Creation writes owner, PRO trial and 12 stages from L/default-stages.ts:2–24.|
|Organization details, bank details, removal|Fully implemented|A/settings.ts:10–110 separates owner writes, checks membership organization, blocks self-removal and soft-deletes membership. Subscription checks differ by action.|
|Staff invitation and reactivation|Partially implemented|A/settings.ts:113–218, A/invite.ts:6–109. Seven-day pending invite, acceptance checks email, expiry and state, upserts role and clears deletedAt. Marketing cannot be selected. Cancellation, resend and routing have gaps below.|
|Invite link and existing-user routing|Broken|src/app/invite-accept/page.tsx:3–5 discards the token. src/app/invite-check/page.tsx:15–55 prioritizes staff and buyer profiles before pending invitations. D/layout.tsx:52–65 redirects users with pending invitations back to invite-check. An existing staff member with a pending invite can loop between dashboard and invite-check.|
|Buyer onboarding, grouped orders and decisions|Partially implemented|L/buyer-context.ts:3–45 can populate a user-wide buyer profile from the current office. B/page.tsx:10–63 groups accepted shares by factory. A/buyer.ts:351–415,485–578 saves profiles and accepts/declines. A/invite.ts:45–80 marks the invite accepted but leaves a newly created share at schema:183 PENDING, requiring another decision.|
|Mode switch and shared order detail|Partially implemented|C/PortalToggle.tsx:11–39 stores a preference and navigates. D/buyer-mode/page.tsx:12–16 redirects to the portal. B/orders/[id]/page.tsx:35–103 reads lines, progress and invoices. Share checks differ across views.|
|External factory directory, manually tracked external POs, tracking history|Backend only|A/portal.ts:28–350 has owner CRUD, status and tracking. C/BuyerModeClient.tsx:101 onward implements a client, but its sole page import is followed by a redirect, with no mounted instance. This is separate from real shared Order records.|

**Mode semantics.** The dashboard’s factory mode is the supplying office workspace. The buyer portal is a user-level purchasing perspective. A factory owner can also be a buyer without changing their membership or subscription. BuyerProfile is unique by user, so switching offices does not create separately scoped buyer identities. Buyer access comes primarily from OrderBuyerAccess or inquiry ownership. A BUYER enum value exists, but the buyer acceptance branch creates a profile and access instead of a staff membership. The toggle hides for a supplied non-owner role. The proxy permits buyer paths through to their page guards (src/proxy.ts:19–73). Hiding a toggle does not establish portal authorization.

### Effective permissions matrix

O = OWNER, M = MARKETING_DEPARTMENT, P = PRODUCTION_DEPARTMENT. Buyer means a normal profile without a staff membership. “Member” below means the server checks organization membership without filtering staff roles. A legacy BUYER membership could also pass such a helper. A check mark denotes an implemented server path, not necessarily visible navigation.

|Operation|O|M|P|Buyer|Evidence|
|---|---|---|---|---|---|
|Office dashboard and orders|Yes|Yes|Yes|Shared portal only|D/layout.tsx:44–87, C/SidebarNav.tsx:43–59|
|Create/edit PO|Yes|Yes|Yes|No|A/order.ts:119–145,290–309, member check|
|Delete PO, share, revoke, visibility preview|Yes|No|No|No|A/order.ts:408–433, A/buyer.ts:12–30,228, A/portal.ts:356,501|
|Progress view / write|Both|View|Both|Shared view|A/progress.ts:150–223|
|Stage library writes, office, bank, staff, notification log|Yes|No|No|No|A/stages.ts:26–137, A/settings.ts:10–270, D/settings/notifications/page.tsx:21–28|
|Factory inquiries, draft and request approval|Yes|Yes|Yes|Own buyer flow|A/inquiry.ts:942,1066,1285,1377|
|Assign / decline supplier inquiry|Yes|Yes|No|No|A/inquiry.ts:1224,1542|
|Approve supplier response|Yes|No|No|No|A/inquiry.ts:1436|
|Merchandising home, commercial quotes, order status|Yes|Yes|No|No|D/merchandising/page.tsx:14–16, A/quotation.ts:83,411, A/merchandising.ts:706–731|
|Schedules, sample operations and BOM creation|Yes|Yes|Actions, hidden home|No ordinary membership|A/t-and-a.ts:102, A/sample.ts:52,508,984, A/bom.ts:27|
|Requisitions and receipts|Yes|No|Actions, hidden home|No|A/bom.ts:135,220,278|
|Fabric and yarn mutations|Yes|No|Yes|No|A/inventory.ts:23,55,82,135,177,216,264|
|Costing and invoice writes|Yes|Yes|Member, hidden navigation|Linked invoice read|A/costing.ts:8,60, A/invoices.ts:50,116,189|
|Packing save / finalize / reopen|All|Save and finalize|No|No|A/export-packing.ts:72–82,330,408|
|Order file link/delete|Yes|Yes|Yes|Download by share|A/documents.ts:18–105, D/orders/[id]/page.tsx:315|
|Checkout and customer portal|Yes|Yes|Yes|No|A/billing.ts:8–64, C/SidebarNav.tsx:51|
|Buyer inquiries, response requests and acceptance|As buyer|As buyer|As buyer|Own|A/inquiry.ts:116,452,747,844. Conversion has weaker checks.|

## Commercial and production workflows

```mermaid
flowchart TD
  Buyer[Buyer draft with styles and files] --> Send[Submit to supplier recipients]
  Send --> Assign[Factory views and assigns]
  Assign --> Draft[Supplier response and internal costing]
  Draft --> Review[Owner approval]
  Review --> Compare[Buyer compares responses]
  Compare -->|Changes| Draft
  Compare -->|Accept| Accepted[Accepted response]
  Accepted --> Convert[Inquiry conversion]
  Convert --> Shared[PO, lines and buyer share]
  Manual[Internal inquiry] --> Quote[Quotation, revisions and price slabs]
  Cost[Costing sheet] --> Quote
  Quote --> Approved[Accepted quotation]
  Approved --> QPO[PO and one style]
  QPO --> BOM[Default BOM]
  QPO --> Schedule[Time and action schedule]
  QPO --> Samples[Link inquiry samples]
  Shared -. missing stages .-> Gap[Production logging blocked]
  QPO -. missing stages .-> Gap
```

```mermaid
flowchart LR
  Library[Stage library] --> Manual[Manual PO plus styles and sizes]
  Excel[First workbook sheet] --> Manual
  Manual --> Pipeline[Ordered stages and final stage]
  Pipeline --> Log[Line and stage quantities]
  Log --> Dashboard[Distribution, fulfillment and deadlines]
  Log --> Notify[Buyer notifications]
  Manual --> Share[Owner shares PO]
  Share --> Portal[Buyer tracking]
  Manual --> Pack[Packing list and cartons]
  Pack --> PDF[PDF or print]
  PDF --> Docs[Optional order document]
  Docs --> Portal
  Manual --> Invoice[Invoice editor]
  Costing[Costing sheet] --> Draft[USD draft invoice]
  Draft --> Invoice
  Invoice --> Portal
  Invoice --> Print[Invoice PDF or print]
```

```mermaid
flowchart TD
  PO[Order] --> TA[Schedule and milestone executions]
  TA --> Delay[Delay, blockers, date changes and cascade]
  PO --> Sample[Sample request and revision]
  Sample --> Development[Development and internal review]
  Development --> Dispatch[Dispatch and receipt]
  Dispatch --> Decision[Recorded buyer decision]
  Decision -->|Revision| Development
  Decision -->|Approved| Release[Release to production]
  Dispatch --> TA
  Decision --> TA
  Release --> PO
  PO --> Materials[Style BOM and requirements]
  Materials --> Reqs[Category requisitions]
  Reqs --> Receipt[Receipt actions]
  Receipt -. no stock posting .-> Inventory[Independent fabric and yarn balances]
```

### Module inventory

|Capability|Status|Behavior and evidence|
|---|---|---|
|Buyer inquiry authoring|Partially implemented|B/inquiries/new/page.tsx:24–110 derives prior counterparties, falls back to up to 20 offices and loads owned drafts. NewInquiryClient.tsx:337–354 uploads files. A/inquiry.ts:20–100,116–443 supports owner-email lookup, multiple recipients, styles, attachments and activity. Lacking a recipient, primaryOrgId may become a literal standalone_buyer value despite the organization FK (A/inquiry.ts:180–198,341–343).|
|Submit, supplier inbox and assignment|Partially implemented|A/inquiry.ts:452–538 updates recipients and notification logs. Lines 942–1177 combine supplier recipients and legacy direct inquiries, mark viewed and load workspace data. Assignment at 1219–1278. Dashboard counter only uses the primary organization and SUBMITTED state, so secondary recipients can disagree with the badge.|
|Supplier negotiation and approval|Partially implemented|A/inquiry.ts:1285–1534 stores drafts, routes approval and submits, 1536–1660 handles declines and comments. Buyer compares and requests changes or accepts at 606–935. A new response version is created only for latest SUBMITTED, while a change request sets CHANGES_REQUESTED, allowing the prior version to be overwritten (790,1314–1326). No write to InquiryApprovalSnapshot found.|
|Tech-pack download|Broken|B/inquiries/[id]/BuyerInquiryDetailClient.tsx:779 and D/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:894 both route attachment IDs to the order-document handler. See API table.|
|Inquiry conversion to a trackable PO|Broken|A/inquiry.ts:1662–1776 creates order, styles and accepted buyer access and closes the inquiry. No OrderStage rows. Accepts fallback recipient, missing agreed price and synthetic quantities. See F3–F5.|
|Factory quotation management|Partially implemented|A/quotation.ts:10–155 creates internal OPEN inquiries and quotes with linked costing, revisions and price slabs. Lines 172–389 allow status change, new revision and duplication. C/QuotationDetailClient.tsx:101–109,614–663 edits slabs. A SENT_TO_BUYER status update does not generate an InquirySupplierResponse. Numbering collision risk below.|
|Quotation conversion to production|Broken|A/quotation.ts:401–497 requires accepted quote, PO and slab. Writes one line and marks converted. Lines 499–573 seed a BOM, attach pre-PO samples and attempt a schedule after commit. No stage creation or buyer access. The schedule result is ignored.|
|Manual PO creation, style entry and Excel import|Fully implemented|D/orders/new/page.tsx:81–85,572 and D/orders/[id]/edit/EditOrderClient.tsx:71–75,555 parse the first sheet with SheetJS. C/OrderStageSelector.tsx, A/stages.ts:141–155 and A/order.ts:119–204 create header, lines and selected stages in a transaction. This is an import, not an Excel export.|
|Order editing and deletion|Partially implemented|A/order.ts:290–399 preserves existing lines after progress, otherwise replaces them. Owner soft deletion at 408–433 marks order and lines. Orders list omits deletedAt filtering while detail excludes deleted records.|
|Stage library|Fully implemented|D/settings/stages/StageLibraryClient.tsx and A/stages.ts:15–155 support list, add, edit, drag reorder and deletion protection for default or referenced templates. Reorder scoping exception in F2.|
|Logging and fulfillment|Partially implemented|A/progress.ts:9–89,94–211,219–269 computes distribution and checks cumulative progress. Writes operator/unit, defect rate and status with actor. D/orders/page.tsx:62–153 calculates completion using final/shipped stage and lead time. Modal and full-page entry use the same action. See F5.|
|Dashboard, order search, completed-order view, deadlines|Partially implemented|D/page.tsx:29–58,182–201,415 and D/orders/page.tsx:34–159 aggregate orders. C/OrdersTableClient.tsx and C/CompletedOrdersSection.tsx provide client views. Soft deletion and visibility are inconsistent across consumers.|
|Owner visibility settings and preview|Partially implemented|C/VisibilitySettingsPanel.tsx calls A/portal.ts:356–410,501 onward. Helper at 455–499 can mask buyer, unit price, deadline and stages and set value/costing flags. D/orders/[id]/page.tsx:69–97 independently applies selected fields. A/order.ts:234–286 uses the helper, while A/progress.ts:242–266 applies a separate subset. Preview cannot prove all views enforce the same rules.|
|Merchandising hub, alerts and order 360|Partially implemented|C/MerchandisingClient.tsx:775–878,1072,1367,1380,1519,1594,1754 provides order, T&A, sample, quotation, BOM, packing and audit tabs. A/merchandising.ts:324–705 aggregates alerts and order detail. Lines 706–857 update status, priority, holds, blockers and milestone dates with reasons. Dedicated dashboard metrics action at 206 lacks a direct caller.|
|Time and action scheduling|Fully implemented|A/t-and-a.ts:90–189 validates ex-factory and planned cut date anchors, 190–353 logs progress and evaluates delay, 354–454 applies selected cascade shifts, 455 onward updates offsets. C/MerchandisingClient.tsx invokes these. A/ta.ts:25–107 is a second, standard/template-based path used by quotation conversion.|
|T&A template creation and alternate cascade controls|Backend only|A/t-and-a.ts:31, A/ta.ts:171,276,303 have no direct active UI call found. Existing templates are read in D/merchandising/page.tsx:133–135.|
|Sample development, measurement and follow-up|Fully implemented|A/sample.ts:13–311 creates requests/revisions, starts development, records internal review and marks ready. Lines 706–976 manage revisions, measurements, tasks and comments. Lines 1052,1135–1378 cover holds, detail, comparison and analytics. C/merchandising/SampleLifecycleHub.tsx, SampleDetailModal.tsx and SampleRevisionCompareModal.tsx connect these operations.|
|Sample dispatch, review and release|Partially implemented|A/sample.ts:312–645 records tracking, delivery, approval, comments or resubmission with milestone changes. Release at 982–1030 checks approval and updates a linked order. Buyer decisions are recorded through factory-side components with office context. No ordinary buyer-portal sample review path found.|
|Sample cancellation and manual relinking|Backend only|A/sample.ts:1093,1434. Cancel is imported at C/merchandising/SampleDetailModal.tsx:47 without a direct call. Automatic quote conversion linking is separate.|
|BOM and purchase requisitions|Partially implemented|A/bom.ts:31–115 computes fabric/yarn/trims/packaging consumption, waste and unit conversions. Lines 133–208 group material requirements into purchase requisitions. Marketing can create a BOM but cannot generate the requisition, production can call generation but cannot enter merchandising home.|
|Receipt and requisition status|Backend only|A/bom.ts:215,273–336 supports status and received quantities, including negative receipt rejection and recomputation. No direct screen caller or automatic stock movement found.|
|Stock management|Fully implemented|D/fabric/page.tsx:4 redirects to inventory. C/InventoryClient.tsx and A/inventory.ts:12–102,123–285 support fabric creation, quantity edits and deletion, yarn creation, quantity and detail edits and deletion. Stock is office-local and independent of BOM/production.|
|Costing editor, list and print|Fully implemented|C/costing/CostingForm.tsx:274–410,473 onward covers yarn, main and trim consumption, waste, fabric rate, accessories, CMT, print, embellishment, margin and sale price. A/costing.ts:8–45 saves sheets. D/costing/[id]/print/PrintCostingClient.tsx:39–58 supports activity, print and C/CostingPDF.tsx download.|
|Costing to invoice|Partially implemented|C/costing/ConvertToInvoiceButton.tsx:34 navigates to editor. A/costing.ts:60–135 chooses sale or DDP USD price, snapshots bank and factory data, creates a draft, then marks the sheet converted. Separate writes and no prior-conversion check allow partial or duplicate results. No order link supplied.|
|Invoice create, edit, buyer rendering and print|Partially implemented|D/invoices/new/page.tsx:15–79 accepts prefill and supplies active orders. C/InvoiceForm.tsx:74–157,187–208,261–285,382–401,1150–1165 selects order, items, currency, custom terms, adjustments, payment percentage, due date and bank data. A/invoices.ts:23–186 reads/saves records. C/InvoicePDF.tsx, C/BuyerOrderInvoices.tsx and C/InvoiceViewerModal.tsx:62 cover output. No independent payment collection or posted ledger found for these trade invoices.|
|Packing drafts, carton detail and finalization|Partially implemented|D/merchandising/packing/new and [id] detail/edit/print mount C/PackingListForm.tsx and C/PackingListDetailView.tsx. A/export-packing.ts:71–308 supports manual or PO-linked lists, carton calculations, weight, pieces and variance. Lines 321–446 check totals and support owner reopening. Validation is aggregate only.|
|Packing PDF, print and attachment|Partially implemented|C/DownloadPackingReportModal.tsx:57–67 renders C/PackingListPDF.tsx to a blob. PrintPackingClient.tsx:80 invokes print. A/export-packing.ts:577–644 stores PDF and order-document link. Local fallback can save a mismatched key.|
|Packing deletion and export-package register|Backend only|A/export-packing.ts:461–503,723–781. Package records invoice, lading, origin and customs reference numbers and a generated status. No underlying customs document generation found. C/MerchandisingClient.tsx:665–678 defines validate/export handlers with no invocation. The old modal starts closed at 127 with no enabling setter found.|
|Order documents and inquiry uploads|Partially implemented|D/orders/[id]/OrderDocumentsSection.tsx:67–82,214 and A/documents.ts:18–105 upload, link, list and delete. Inquiry files are independently stored. See F6 and API table.|
|Activity, notification history and merchandising audit|Partially implemented|L/activity.ts:37–43 uses NotificationLog for ACTIVITY_LOG. L/send-email.ts:28–61 also records delivery outcomes. A/audit.ts:8–38 writes separate before/after data and catches failures. D/settings/notifications/page.tsx:21–38 is owner-only. InquiryActivityEvent is a third timeline. No single complete transaction history.|
|Provider delivery and rendered output fidelity|Unverified|Resend, reset mail fallback, R2, actual browser prints, layout pagination, currency glyphs and PDF downloads were not exercised.|

## Office subscription and billing

```mermaid
flowchart LR
  Org[Office created] --> Trial[14-day PRO trial]
  Trial --> Gate[Dashboard access decision]
  Gate -->|Blocked| Billing[Billing page]
  Billing --> Checkout[Monthly or yearly variant with office ID]
  Checkout --> Return[Success page with plan parameter]
  Checkout --> Event[Signed provider webhook]
  Event --> Sub[Upsert office subscription]
  Sub --> Gate
  Billing --> MyOrders[Provider My Orders]
```

|Capability|Status|Evidence|
|---|---|---|
|One subscription per office, multiple users|Fully implemented|schema:200–214,424–437 makes user/office pairs and subscription.organizationId unique. src/app/onboarding/actions.ts:102–128 creates one trial. A/billing.ts:23–44 sends organization metadata. No seat multiplier found.|
|Supplied $200 monthly price|Broken|C/landing/PricingSection.tsx:43–47, D/billing/page.tsx:178–205,253–284, D/billing/success/SuccessClient.tsx:43 and src/app/api/webhooks/lemonsqueezy/route.ts:95–100 use $199 monthly and $2,149 yearly. The stated $239 saving is relative to $199 × 12. The separate $200–500 onboarding card is a one-time service.|
|Live checkout amount and payment settlement|Unverified|A/billing.ts:14–50 selects a configured provider variant. Neither amount nor charge success can be inferred from UI text.|
|Entitlement enforcement|Partially implemented|L/subscription-gate.ts:7–16,41–96 caches for 60 seconds, denies absent/canceled plans, allows active and unexpired trials and gives past-due accounts three days beyond period end. Missing dates leave the corresponding expiry test false. D/layout.tsx:87 and C/DashboardShell.tsx:217–253 pass access to a client gate. C/SubscriptionGate.tsx:18–23 exempts exactly /dashboard/billing. Direct checks found in A/order.ts:138, A/buyer.ts:19 and A/settings.ts:13,78,126. Edits, progress, costing, invoicing and most merchandising actions do not repeat this check.|
|Webhook state, messages and success page|Partially implemented|src/app/api/webhooks/lemonsqueezy/route.ts:10–75 verifies signature, reads custom organization ID and upserts PRO. Status starts ACTIVE and unknown cases fall through, on_trial also maps to ACTIVE. No event receipt deduplication or stale-event ordering check found. Lines 77–117 send confirmation. D/billing/success/page.tsx:12–42 and SuccessClient.tsx:43,78,149 use a plan parameter and display a printable confirmation without reconciling a specific charge. The return route can race the cached entitlement.|
|Customer self-service|Partially implemented|A/billing.ts:53–64 redirects members to generic provider My Orders. It does not create a customer-specific portal session.|
|Onboarding service, WhatsApp, PDF add-on and custom parser cards|UI only|D/billing/page.tsx:335–358 shows descriptions and prices with no add-on purchase path. PDF export is labeled coming soon here although specific PDF tools already exist elsewhere.|

## API route inventory

All paths below are under `src/app/api/` and terminate in route.ts. The proxy matcher excludes API routes, so each handler's own checks matter.

|Path and method|Status|Trace|
|---|---|---|
|auth/[...nextauth] GET, POST|Fully implemented|Lines 1–2 delegate to src/auth.ts. Provider-specific caveat above.|
|user/workspaces GET|Fully implemented|Lines 7–44 use the current user’s active memberships and return workspace and role data to C/WorkspaceSwitcher.tsx:31.|
|factory/inquiries/count GET|Partially implemented|Lines 7–31 count SUBMITTED inquiries on the primary organization, unlike A/inquiry.ts:952–1003.|
|upload POST|Partially implemented|Lines 7–87 accept authenticated multipart data, buffer it, attempt R2 and return key/metadata or write public/uploads. No consistent office, size or file-type policy found in this handler.|
|upload/presign POST|Partially implemented|Lines 5–46 check session, configuration, filename and content type, return signed upload details. D/settings/SettingsClient.tsx:272 and C/MerchandisingClient.tsx:2993 use this route.|
|documents/[id] GET|Partially implemented|Lines 11–67 read OrderDocument, check organization or user/email share, and issue a URL or redirect. No accepted-state predicate.|
|documents/inquiries/[id] GET|Backend only|Lines 11–69 read InquiryAttachment, authorize the primary office or buyer and sign its key. Neither inquiry detail link uses it. Additional supplier recipients are absent from its decision.|
|webhooks/lemonsqueezy POST|Partially implemented|Lines 10–120 perform signature verification, organization subscription updates and confirmation email as described above.|

## Database relationship overview

|Area|Relationships and consistency boundaries|Schema lines|
|---|---|---|
|Identity|User has accounts, sessions, reset and email verification records. Auth.js actually selects JWT sessions. User ↔ Organization via OrgMembership. TeamInvite stores an intended role separately.|9–155,200–216,461–490|
|Buyer|One profile per user. OrderBuyerAccess associates an order with the profile's userId, granting user and organization. Unique per order and buyer, status is a string.|156–199|
|Production|StageTemplate supplies reusable definitions. Order has ordered OrderStage rows and OrderLineItem rows. StageProgressLog references a line and a stage separately plus actor and office. OrderDocument belongs to order and office.|217–375|
|Commercial|Organization owns subscription, log, invoices, costing and audit rows. InvoiceRecord.orderId and CostingSheet.invoiceId are scalar links without declared order/invoice relations. OrderVisibilityRule has a unique order/role pair but only an organization relation.|413–460,491–647,1530–1550|
|Planning and samples|TaTemplate → template milestones. One schedule per order → MilestoneExecution. SampleRequest can relate to inquiry or order and has SampleRevision history. Additional task and measurement content is stored as structured data.|648–906|
|Sourcing|Inquiry belongs to a primary organization with optional buyer context, styles, files, comments, activity, snapshots and recipients. Each inquiry/supplier pair is unique and holds versioned responses. Quotation links inquiry and costing to revisions and slabs.|907–1247|
|Materials and shipping|Fabric and yarn are independent office records. StyleBOM → BOMItem and requisitions → requisition items. PackingList → CartonItem and export packages. A packing list can exist before a PO link.|376–412,1248–1468|
|External tracking|ExternalFactory → ExternalOrder → ExternalOrderTracking. These records do not become supplier office Order rows through the portal logic.|1469–1529|

## Prioritized defect and consistency register

Priority reflects potential impact in source. Findings describe required invariants and observed code paths, without live exploitation or claims of actual data loss.

### Critical · identity and tenant boundaries

1. **F1 — Account identity.** A/user.ts:66–86,98–145 prefers a supplied user ID to the authenticated session ID. Presence of the resolved ID is used as the guard. The existing-password comparison is conditional on a stored password. Self-service identity is not reliably bound to the signed-in account.
2. **F2 — Inconsistent record ownership.** Compare A/settings.ts:87–102, which checks membership organization, with cancel/resend at 221–271, A/buyer.ts:228–243 revoke and A/stages.ts:86–101 reorder. These actions check a role but do not consistently bind target records to that office. A/invite.ts:112–137 declines without the acceptance path’s address/state checks and also deletes the caller's membership for that organization. A/documents.ts:118–146 checks sign-in but lists by order ID alone. That last helper lacks a detected active caller.
3. **F3 — Buyer and supplier data separation.** A/inquiry.ts:550–599 includes the latest response and returns entire recipients. B/inquiries/page.tsx:20–26 sends these records to a client component. This includes internalNotes and potentially internalCosting (schema:1024,1060). Detail filtering at A/inquiry.ts:635–703 removes internal costing and internal comments but maps responses without restricting them to approved releases. The office-wide billing boundary is separate from this cross-office disclosure.
4. **F4 — Conversion authority and state.** A/inquiry.ts:1662–1708 requires sign-in but does not establish buyer ownership or supplier membership for conversion, require the chosen response to be accepted, or exclude a previous conversion. It can fall back to the first recipient. Lines 1725–1732 prefer a style target price to the accepted amount and substitute cotton, 180 GSM, a fixed size mix and 1,000 pieces when values are missing. Such values become operational data.

### High · operational correctness

5. **F5 — Production invariants.** Only A/order.ts:188 creates OrderStage records. A/inquiry.ts:1706–1763 and A/quotation.ts:465–495 do not. A/progress.ts:94–147,163–196 needs a stage, checks its office but does not compare its order with the line’s order. The cumulative read/check and insert are separate. Simultaneous logs can pass the same remaining balance. Sequence logic expects consecutive stages starting at one, whereas A/order.ts:64–99,128–135 checks count and one final flag without proving continuity or final position. Numeric strings can become zero at 166 and 348.
6. **F6 — Buyer acceptance and storage.** A/buyer.ts:609–612 and A/invoices.ts:204–209 require ACCEPTED. B/orders/[id]/page.tsx:39–65 and the order document API:34–45 do not. A/buyer.ts:186–216 labels returned shares active without a matching status filter. L/r2.ts:112–117 returns local upload paths without R2. Those files are under public, outside the private download decision. A/export-packing.ts:621–632 generates a second timestamp after writing the file, so the saved key may differ. If R2 remains configured after a failed upload, L/r2.ts:120–129 still signs a remote lookup.
7. **F7 — Number collisions.** A/quotation.ts:26–28,93–95,322–325 and A/export-packing.ts:119–129,752–755 count per office but use globally unique identifiers (schema:951,1183,1379,1450). Two offices starting at the same sequence in a year produce the same number. Count-plus-one is also non-atomic. A/invoices.ts:10–20 counts all years while A/costing.ts:84–94 filters to the current year. Invoice and sheet numbers lack analogous uniqueness guarantees.
8. **F8 — Production quantities and costing.** A/quotation.ts:458–461,499–548 uses zero size defaults, a constant 0.25 grams regardless of costing components, fixed jersey, buttons and polybag. At 1,000 pieces and 12% waste this yields 0.28 kg of fabric. A/bom.ts:42–75 instead uses entered consumption, units, width and GSM. C/costing/CostingForm.tsx:408–410 defaults a zero profit entry to 10% and applies markup to cost. A/invoices.ts:67–94,136–167 accepts client totals and optional order references without recomputing or validating linked order ownership. A/costing.ts:16–20 spreads input into updates.
9. **F9 — Packing readiness.** D/orders/[id]/page.tsx:125–148 adds packing and final-stage counts, so 50 packed and 50 shipped from the same 50 units can satisfy a 100-unit threshold. A/export-packing.ts:179–211,347–368 checks total pieces, not per-style/size fulfillment. Export package logic at 744 tests isValidated, which may already be true on a matching draft.
10. **F10 — Deleted and inaccessible records.** D/orders/page.tsx:35–49,148–159 omits soft-delete filters, unlike A/order.ts:219–223 and D/orders/[id]/page.tsx:59. Records can remain listed but fail to open. D/merchandising/page.tsx:45–154 and D/inventory/page.tsx:18–48 catch combined query failures and continue with empty defaults. Missing schema or query failures can look like no business records.

### Medium · duplicated paths and diagnostic gaps

- **F11 — Audit reliability.** A/audit.ts:8–38 accepts actor and organization parameters and swallows logging errors. A/activity.ts:5–10 uses session identity but accepts organization input. A/recordBuyerView.ts:9–21 increments by order ID and B/BuyerPortalClient.tsx:172–178 iterates grouped orders. The count need not represent a deliberate detail view. L/send-email.ts:28–49 records success after awaiting the provider without checking a returned error object. A/progress.ts:199–200 starts notifications without awaiting completion.
- **F12 — Parallel implementations.** L/subscription.ts:3–43 grants trial-like access for a missing subscription, unlike the active L/subscription-gate.ts:41–52. The former has no detected import path. A/ta.ts and A/t-and-a.ts both schedule the same tables. The two inquiry paths share Inquiry but use different recipient, approval, numbering and conversion logic. Production completion, commercial status and packing status are independently maintained. The new/edit workbook parsers and the direct/costing invoice number generators duplicate logic.
- **F13 — Unused and disconnected code.** Appendix A lists unreachable imports including C/InvoicePDF_old.tsx, C/CostingForm.tsx (the active one is in C/costing), C/FabricClient.tsx, C/InviteAutoJoin.tsx, C/ScrollSequence.tsx and D/orders/[id]/GenerateBuyerLinkButton.tsx. Appendix B also shows action definitions without direct consumers. Reads such as getPackingListById are duplicated by page-level queries. A missing call alone does not prove a feature is absent.
- **F14 — Integration gaps.** An approved supplier response does not produce a versioned merchandising Quotation. A quotation status is not a published response. A T&A schedule is not a production pipeline. A manually created PO does not automatically receive the quotation path’s BOM or schedule. Materials receipts do not update stock. An export package stores reference numbers independently of InvoiceRecord. A printable invoice does not by itself create an OrderDocument. A trade invoice is unrelated to the office's Lemon Squeezy subscription.

## Verification results

|Check|Result|Scope|
|---|---|---|
|Local TypeScript `node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false`|Passed, exit 0|Current local client and types. A second run confirmed the result. No incremental file written.|
|Local ESLint `node node_modules/eslint/bin/eslint.js --no-cache`|Failed, exit 1|1,087 findings, 702 errors and 385 warnings. Includes explicit any and require-style imports. No fixes applied. This is a fresh run, not eslint-report.json.|
|Automated tests|Unverified|No package test script or application test/spec suite located. No behavioral pass claimed.|
|Database, provider, production build and browser flows|Unverified|Not run. Build writes generated outputs. Several nominal database utilities contain mutations. External auth, payments, email and file delivery depend on deployment state.|

### Reading the evidence appendices

The appendices provide the file-by-file coverage trail and complement the status tables. They are generated from syntax and schema declarations in the working copy. A direct named call is evidence of code, not proof a control mounts or the operation succeeds. The UI findings above account for known redirects and unbound handlers.

## Appendix A · Source coverage and wiring

Each row spans lines 1 through the indicated end. @ marks the first matching line. Call column records direct named action calls, selected infrastructure calls and Prisma operations. Render column records locally implemented JSX dependencies. Static imports include dynamic literal imports and re-exports. A dash means no match by that rule. Reachability includes imports that might only supply types.

|Source|End|Direct calls|Rendered local symbols or route entry|
|---|---:|---|---|
|`src/app/actions/activity.ts`|11|auth@6|logClientActivity@5|
|`src/app/actions/audit.ts`|64|prisma.auditLog.create@21, getOrgContext@46, prisma.auditLog.findMany@49|recordAuditEvent@8, getAuditLogsForEntity@41|
|`src/app/actions/billing.ts`|66|getOrgContextWithRole@11, redirect@50|createCheckoutSession@8, createCustomerPortalSession@53|
|`src/app/actions/bom.ts`|353|getOrgContext@26, prisma.styleBOM.create@99, recordAuditEvent@115, prisma.styleBOM.findUnique@140, prisma.$transaction@165, tx.materialRequisition.create@173, prisma.materialRequisition.update@225, prisma.styleBOM.findMany@252, prisma.materialRequisition.findMany@261, prisma.requisitionItem.findUnique@287, tx.requisitionItem.update@304, tx.materialRequisition.update@329|generateStyleBOM@9, generateMaterialRequisitions@133, updateRequisitionStatus@215, getBOMsForOrganization@248, updateRequisitionItemReceipt@273|
|`src/app/actions/buyer.ts`|656|getOrgContextWithRole@17, getSubscriptionAccess@19, prisma.order.findFirst@28, prisma.buyerProfile.findFirst@38, prisma.user.findUnique@43, prisma.buyerProfile.create@47, prisma.orderBuyerAccess.upsert@60, sendEmail@83, prisma.teamInvite.create@106, prisma.teamInvite.findUnique@150, prisma.teamInvite.update@176, prisma.orderBuyerAccess.findMany@186, prisma.teamInvite.findMany@194, prisma.orderBuyerAccess.delete@235, prisma.notificationLog.findFirst@263, auth@360, prisma.buyerProfile.upsert@372, prisma.user.update@398, prisma.buyerProfile.findUnique@419, prisma.orderBuyerAccess.updateMany@438, prisma.orderBuyerAccess.findUnique@491, prisma.orderBuyerAccess.update@518, prisma.order.findUnique@596, prisma.orderBuyerAccess.findFirst@608, prisma.invoiceRecord.findMany@627|inviteBuyerToOrder@12, acceptBuyerInvite@145, getBuyerAccessForOrder@182, revokeBuyerAccess@228, notifyBuyersOfProgress@249, notifyBuyersOfOrderUpdate@300, saveBuyerProfileAction@351, getBuyerProfileAction@415, getSharedOrdersForBuyer@428, acceptSharedOrder@485, declineSharedOrder@549, getOrderInvoicesAndDocs@586|
|`src/app/actions/costing.ts`|152|getOrgContext@9, prisma.costingSheet.update@16, prisma.costingSheet.count@24, prisma.costingSheet.create@35, prisma.costingSheet.findUnique@64, prisma.invoiceRecord.count@85, prisma.invoiceRecord.create@115|saveCostingSheet@8, convertCostingToInvoice@60|
|`src/app/actions/documents.ts`|150|auth@27, getOrgContextWithRole@32, prisma.order.findUnique@34, prisma.orderDocument.create@44, getPresignedDownloadUrl@53, prisma.orderDocument.findUnique@88, prisma.orderDocument.delete@101, prisma.orderDocument.findMany@125|uploadOrderDocument@18, deleteOrderDocument@80, getOrderDocumentsWithUrls@118|
|`src/app/actions/export-packing.ts`|806|getOrgContext@72, prisma.order.findUnique@90, prisma.packingList.findUnique@105, prisma.packingList.count@123, prisma.$transaction@182, tx.packingList.update@187, tx.cartonItem.deleteMany@216, tx.packingList.create@218, tx.cartonItem.create@250, recordAuditEvent@279, prisma.packingList.update@363, prisma.packingList.delete@481, prisma.order.findMany@554, uploadBufferToR2@608, prisma.orderDocument.create@635, savePackingList@668, finalisePackingListAction@720, prisma.exportDocumentPackage.count@752, prisma.exportDocumentPackage.create@755, prisma.packingList.findMany@791|savePackingList@71, finalisePackingListAction@321, unfinalisePackingListAction@405, deletePackingListAction@461, getPackingListById@511, getOrdersForPackingAction@550, savePackingListToOrderDocumentsAction@577, createPackingList@661, addCartonSlabs@677, validatePackingList@719, generateExportPackage@723, getPackingListsForOrganization@787|
|`src/app/actions/fabric.ts`|2|—|—|
|`src/app/actions/inquiry.ts`|1793|auth@30, prisma.orgMembership.findFirst@41, prisma.inquiry.count@104, prisma.user.findUnique@171, prisma.inquiry.findUnique@210, prisma.$transaction@223, tx.inquiry.update@224, tx.inquiryRecipient.create@252, tx.inquiryRecipient.delete@265, tx.inquiryStyle.deleteMany@273, tx.inquiryStyle.createMany@274, tx.inquiryAttachment.deleteMany@302, tx.inquiryAttachment.createMany@303, tx.inquiryActivityEvent.create@316, tx.inquiry.create@341, tx.inquiryRecipient.updateMany@495, tx.notificationLog.create@521, prisma.inquiry.findMany@556, prisma.inquiryRecipient.findUnique@758, tx.inquiryRecipient.update@779, tx.inquirySupplierResponse.update@787, tx.inquiryComment.create@804, getOrgContext@947, prisma.inquiryRecipient.findMany@967, prisma.inquiryRecipient.findFirst@1071, prisma.inquiryRecipient.create@1111, prisma.inquiryRecipient.update@1140, prisma.inquiryActivityEvent.findMany@1150, prisma.costingSheet.findMany@1159, prisma.quotation.findMany@1176, tx.inquirySupplierResponse.create@1346, prisma.inquiryComment.create@1641, prisma.order.count@1697, tx.order.create@1706, tx.orderLineItem.create@1721, tx.orderBuyerAccess.upsert@1739|lookupFactoryByOwnerEmail@20, createOrUpdateDraftInquiry@116, submitInquiry@452, getBuyerInquiries@550, getBuyerInquiryById@606, buyerRequestSupplierChanges@747, buyerAcceptSupplierResponse@844, getFactoryInquiries@942, getFactoryInquiryWorkspace@1066, assignInquiryRecipient@1219, saveSupplierResponseDraft@1285, submitSupplierResponseForApproval@1377, approveAndSubmitSupplierResponse@1431, declineInquiryRecipient@1536, addInquiryComment@1606, convertInquiryToOrder@1662|
|`src/app/actions/inventory.ts`|289|getOrgContext@13, prisma.fabricInventoryItem.findMany@15, prisma.fabricInventoryItem.create@36, prisma.fabricInventoryItem.findUnique@59, prisma.fabricInventoryItem.update@68, prisma.fabricInventoryItem.delete@95, prisma.yarnInventoryItem.create@145, prisma.yarnInventoryItem.findUnique@185, prisma.yarnInventoryItem.update@204, prisma.yarnInventoryItem.delete@279|getFabricItems@12, createFabricItem@21, updateFabricQuantity@53, deleteFabricItem@80, addYarnItem@123, updateYarnQuantity@167, updateYarnItem@216, deleteYarnItem@264|
|`src/app/actions/invite.ts`|141|auth@7, prisma.teamInvite.findUnique@12, prisma.teamInvite.update@21, prisma.buyerProfile.upsert@33, prisma.orderBuyerAccess.upsert@49, prisma.buyerProfile.findUnique@77, prisma.orgMembership.upsert@83, prisma.orgMembership.deleteMany@132|acceptInviteAction@6, declineInviteAction@112|
|`src/app/actions/invoices.ts`|217|getOrgContext@11, prisma.invoiceRecord.count@14, prisma.invoiceRecord.findMany@26, prisma.invoiceRecord.findUnique@38, getNextInvoiceNumber@68, prisma.invoiceRecord.create@80, prisma.invoiceRecord.update@154, auth@190, prisma.orderBuyerAccess.findFirst@204|getNextInvoiceNumber@10, getInvoices@23, getInvoiceById@35, createInvoice@50, updateInvoice@116, getBuyerInvoiceById@189|
|`src/app/actions/merchandising.ts`|869|getOrgContext@207, prisma.order.findMany@214, prisma.orderTaSchedule.findMany@227, prisma.sampleRequest.findMany@231, prisma.styleBOM.findMany@235, prisma.materialRequisition.findMany@239, prisma.packingList.findMany@243, prisma.order.findUnique@500, prisma.quotation.findMany@567, prisma.costingSheet.findMany@579, prisma.auditLog.findMany@585, prisma.order.update@727, recordAuditEvent@737, prisma.milestoneExecution.findUnique@770, prisma.milestoneExecution.update@779|getMerchandisingDashboardMetrics@206, getMerchandisingCommandCenterAlerts@324, getOrder360View@496, updateOrderMerchandisingStatus@706, toggleMilestoneBlocker@759, updateMilestoneDateWithReason@806|
|`src/app/actions/order.ts`|443|getOrgContext@120, getSubscriptionAccess@138, prisma.$transaction@145, tx.order.create@146, tx.orderLineItem.create@171, tx.orderStage.createMany@188, prisma.order.findMany@218, getOrgContextWithRole@235, prisma.order.findUnique@238, prisma.orderVisibilityRule.findUnique@260, applyVisibilityFiltering@286, tx.order.update@324, tx.orderLineItem.deleteMany@339, notifyBuyersOfOrderUpdate@392, prisma.orgMembership.findUnique@411, tx.orderLineItem.updateMany@430|createOrder@119, getOrders@215, getOrderById@234, updateOrder@290, deleteOrder@408|
|`src/app/actions/portal.ts`|541|requireOwner@37, prisma.externalFactory.create@43, prisma.externalFactory.findFirst@74, prisma.externalFactory.update@79, prisma.externalFactory.delete@107, prisma.externalFactory.findMany@121, prisma.externalOrder.create@165, prisma.externalOrder.findFirst@208, prisma.externalOrder.update@213, prisma.externalOrder.delete@271, prisma.externalOrderTracking.create@302, prisma.externalOrder.findMany@332, prisma.order.findFirst@369, prisma.orderVisibilityRule.upsert@376, prisma.orderVisibilityRule.findUnique@420, prisma.orderVisibilityRule.findMany@439, prisma.order.findUnique@510, applyVisibilityFiltering@535|createExternalFactory@28, updateExternalFactory@62, deleteExternalFactory@98, getExternalFactories@118, createExternalOrder@140, updateExternalOrder@190, updateExternalOrderStatus@238, deleteExternalOrder@262, logExternalTracking@282, getExternalOrders@328, createOrUpdateVisibilityRule@356, getVisibilityRule@412, getVisibilityRulesForOrder@435, applyVisibilityFiltering@455, previewOrderAsRole@501|
|`src/app/actions/progress.ts`|300|getOrgContext@10, prisma.order.findMany@12, prisma.orderStage.findUnique@105, prisma.orderStage.findMany@113, getOrgContextWithRole@158, prisma.orderLineItem.findUnique@163, validateProgressLog@174, prisma.stageProgressLog.create@186, notifyBuyersOfProgress@200, prisma.orderVisibilityRule.findMany@243, prisma.order.findUnique@275|getStageDistribution@9, validateProgressLog@94, logProductionProgress@150, getActiveOrdersWithLineItems@219, getOrderProgressData@272|
|`src/app/actions/quotation.ts`|625|getOrgContext@19, prisma.inquiry.create@30, recordAuditEvent@45, prisma.$transaction@97, tx.quotation.create@98, tx.quotationRevision.create@118, tx.quotationSlab.createMany@140, tx.inquiry.update@145, prisma.quotation.findUnique@182, prisma.quotation.update@192, tx.quotation.update@272, prisma.quotation.count@322, tx.order.create@465, tx.styleBOM.create@512, tx.sampleRequest.updateMany@556, generateOrderTaSchedule@570, prisma.inquiry.findMany@603, prisma.quotation.findMany@608|createInquiry@10, createQuotation@63, updateQuotationStatus@172, addQuotationRevision@216, duplicateQuotation@300, acceptQuotationAndConvertToOrder@401, getQuotationsForOrganization@599|
|`src/app/actions/recordBuyerView.ts`|25|prisma.order.update@13|recordBuyerView@9|
|`src/app/actions/sample.ts`|1450|getOrgContext@51, prisma.sampleRequest.count@62, prisma.$transaction@65, tx.sampleRequest.create@66, tx.sampleRevision.create@97, recordAuditEvent@113, prisma.sampleRequest.findUnique@147, tx.sampleRevision.update@160, tx.sampleRequest.update@168, tx.milestoneExecution.findFirst@380, tx.milestoneExecution.update@388, dispatchSampleWithTracking@427, logSampleDelivery@501, reviewSampleByBuyer@687, prisma.sampleRequest.update@889, tx.order.update@1018, prisma.sampleRequest.findMany@1294, prisma.sampleRevision.update@1418|createSampleRequest@13, startSampleDevelopment@140, performInternalReview@192, markSampleReadyForDispatch@271, dispatchSampleWithTracking@312, dispatchSample@423, logSampleDelivery@434, logBuyerReceipt@500, reviewSampleByBuyer@508, approveSample@686, rejectSample@690, createSampleRevision@706, updateSampleMeasurements@784, addSampleTaskRequest@858, toggleSampleTaskStatus@901, addSampleComment@938, releaseSampleToProduction@982, toggleSampleHold@1052, cancelSampleRequest@1093, getSampleDetail@1135, compareSampleRevisions@1196, getSampleAnalytics@1290, updateSampleStatus@1380, linkSampleToOrder@1434|
|`src/app/actions/settings.ts`|302|getOrgContextWithRole@11, getSubscriptionAccess@13, prisma.organization.update@23, prisma.orgMembership.findUnique@87, prisma.orgMembership.update@100, prisma.orgMembership.findFirst@131, prisma.teamInvite.findFirst@142, prisma.teamInvite.create@161, prisma.notificationLog.create@201, prisma.teamInvite.findUnique@228, prisma.teamInvite.update@236|updateOrganization@10, updateOrgBankDetails@40, removeMember@75, inviteMember@113, cancelInviteAction@221, resendInvitation@245|
|`src/app/actions/stages.ts`|191|getOrgContext@16, prisma.stageTemplate.findMany@18, getOrgContextWithRole@27, prisma.stageTemplate.count@32, prisma.stageTemplate.create@37, prisma.stageTemplate.findUnique@64, prisma.stageTemplate.update@70, prisma.$transaction@93, prisma.orderStage.count@124, prisma.stageTemplate.delete@133, prisma.order.findMany@149|getStageTemplates@15, createStageTemplate@26, updateStageTemplate@55, reorderStageTemplates@86, deleteStageTemplate@109, getRecentStageTemplatesOrDefaults@141|
|`src/app/actions/t-and-a.ts`|498|getOrgContext@43, prisma.taTemplate.create@53, recordAuditEvent@72, prisma.order.findUnique@120, prisma.orderTaSchedule.findUnique@127, prisma.$transaction@131, tx.milestoneExecution.deleteMany@133, tx.orderTaSchedule.delete@134, tx.orderTaSchedule.create@137, tx.milestoneExecution.createMany@164, prisma.milestoneExecution.findUnique@214, prisma.milestoneExecution.update@247, prisma.milestoneExecution.findMany@306, prisma.orderTaSchedule.update@319, tx.milestoneExecution.update@404, tx.milestoneExecution.findMany@415, tx.orderTaSchedule.update@428|createTaTemplate@31, initializeOrderTaSchedule@90, logMilestoneProgress@190, applyCascadeShift@354, updateMilestoneOffset@455|
|`src/app/actions/ta.ts`|398|getOrgContext@31, prisma.orderTaSchedule.findUnique@42, prisma.taTemplate.findUnique@48, prisma.$transaction@66, tx.milestoneExecution.deleteMany@68, tx.orderTaSchedule.delete@69, tx.orderTaSchedule.create@72, tx.milestoneExecution.createMany@100, recordAuditEvent@107, tx.milestoneExecution.update@153, prisma.milestoneExecution.findUnique@184, tx.milestoneExecution.findMany@235, tx.orderTaSchedule.update@248|generateOrderTaSchedule@25, updateMilestoneProgress@171, getTaScheduleForOrder@276, executeMilestoneCascade@303|
|`src/app/actions/user.ts`|290|prisma.user.findUnique@39, prisma.user.create@50, auth@73, prisma.user.update@80, changePassword@149, prisma.passwordResetToken.create@168, prisma.passwordResetToken.findUnique@267, prisma.$transaction@277, prisma.passwordResetToken.update@282|registerUser@24, updateUserProfile@66, changePassword@98, changeUserPassword@148, sendPasswordReset@152, resetPassword@256|
|`src/app/api/auth/[...nextauth]/route.ts`|3|—|—|
|`src/app/api/documents/[id]/route.ts`|73|auth@11, prisma.orderDocument.findUnique@17, getPresignedDownloadUrl@49|GET@6|
|`src/app/api/documents/inquiries/[id]/route.ts`|75|auth@11, prisma.inquiryAttachment.findUnique@17, getPresignedDownloadUrl@52|GET@6|
|`src/app/api/factory/inquiries/count/route.ts`|35|auth@9, prisma.inquiry.count@19|GET@7|
|`src/app/api/upload/presign/route.ts`|49|auth@7, getPresignedUploadUrl@32|POST@5|
|`src/app/api/upload/route.ts`|90|auth@9, uploadBufferToR2@34, getPresignedDownloadUrl@45|POST@7|
|`src/app/api/user/workspaces/route.ts`|48|auth@9, prisma.orgMembership.findMany@14|GET@7|
|`src/app/api/webhooks/lemonsqueezy/route.ts`|123|prisma.subscription.upsert@56, prisma.organization.findUnique@80|POST@10|
|`src/app/buyer-portal/BuyerPortalClient.tsx`|1028|acceptSharedOrder@89, router.refresh@93, declineSharedOrder@105, recordBuyerView@178, saveBuyerProfileAction@196, signOut@381|PortalToggle@327|
|`src/app/buyer-portal/inquiries/BuyerInquiriesClient.tsx`|406|—|PortalToggle@180|
|`src/app/buyer-portal/inquiries/[id]/BuyerInquiryDetailClient.tsx`|1091|buyerAcceptSupplierResponse@120, router.refresh@137, buyerRequestSupplierChanges@165, convertInquiryToOrder@195, router.push@198, addInquiryComment@212|PortalToggle@277|
|`src/app/buyer-portal/inquiries/[id]/page.tsx`|30|auth@11, redirect@12, getBuyerInquiryById@15|BuyerInquiryDetailClient@22|
|`src/app/buyer-portal/inquiries/new/NewInquiryClient.tsx`|1149|lookupFactoryByOwnerEmail@238, fetch@337, createOrUpdateDraftInquiry@417, router.push@420, submitInquiry@452|PortalToggle@492|
|`src/app/buyer-portal/inquiries/new/page.tsx`|131|auth@12, redirect@13, prisma.orderBuyerAccess.findMany@29, prisma.inquiry.findMany@38, prisma.organization.findMany@83, prisma.inquiry.findUnique@104|NewInquiryClient@114|
|`src/app/buyer-portal/inquiries/page.tsx`|40|auth@8, redirect@9, getBuyerInquiries@20|BuyerInquiriesClient@24|
|`src/app/buyer-portal/orders/[id]/page.tsx`|381|auth@35, redirect@36, prisma.orderBuyerAccess.findFirst@39, prisma.invoiceRecord.findMany@71, prisma.stageProgressLog.findMany@102|PortalToggle@142, BuyerOrderInvoices@336|
|`src/app/buyer-portal/page.tsx`|94|auth@10, redirect@11, prisma.orderBuyerAccess.findMany@23|BuyerPortalClient@81|
|`src/app/buyer/onboarding/page.tsx`|305|saveBuyerProfileAction@45, router.push@58, router.refresh@59|BuyerOnboardingPage@23|
|`src/app/dashboard/billing/loading.tsx`|25|—|BillingLoading@1|
|`src/app/dashboard/billing/page.tsx`|382|auth@14, redirect@15, prisma.organization.findUnique@17, createCustomerPortalSession@49, createCheckoutSession@74|BillingPage@7|
|`src/app/dashboard/billing/success/SuccessClient.tsx`|348|createCustomerPortalSession@70, window.print@78|SuccessClient@31|
|`src/app/dashboard/billing/success/page.tsx`|48|auth@9, redirect@10, prisma.organization.findUnique@16, prisma.user.findUnique@20|SuccessClient@34|
|`src/app/dashboard/buyer-mode/page.tsx`|19|auth@11, redirect@12|BuyerModePage@10|
|`src/app/dashboard/costing/[id]/page.tsx`|57|auth@8, redirect@9, prisma.organization.findUnique@13, prisma.costingSheet.findUnique@18|ConvertToInvoiceButton@43, CostingForm@53|
|`src/app/dashboard/costing/[id]/print/PrintCostingClient.tsx`|355|router.back@31, logClientActivity@39, window.print@40|CostingPDF@48|
|`src/app/dashboard/costing/[id]/print/page.tsx`|30|auth@7, redirect@8, prisma.organization.findUnique@12, prisma.costingSheet.findUnique@17|PrintCostingClient@28|
|`src/app/dashboard/costing/new/page.tsx`|41|auth@16, redirect@17, prisma.organization.findUnique@19|CostingForm@37|
|`src/app/dashboard/costing/page.tsx`|196|auth@15, redirect@16, prisma.organization.findUnique@18, prisma.costingSheet.findMany@23|CostingListPage@14|
|`src/app/dashboard/fabric/loading.tsx`|22|—|FabricLoading@1|
|`src/app/dashboard/fabric/page.tsx`|6|redirect@4|FabricPageRedirect@3|
|`src/app/dashboard/inquiries/FactoryInquiriesClient.tsx`|390|—|FactoryInquiriesClient@29|
|`src/app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx`|1162|assignInquiryRecipient@179, router.refresh@189, saveSupplierResponseDraft@226, submitSupplierResponseForApproval@245, approveAndSubmitSupplierResponse@265, declineInquiryRecipient@287, convertInquiryToOrder@315, router.push@318, addInquiryComment@333|FactoryInquiryWorkspaceClient@63|
|`src/app/dashboard/inquiries/[id]/page.tsx`|54|getOrgContext@13, getFactoryInquiryWorkspace@17, prisma.orgMembership.findMany@18|FactoryInquiryWorkspaceClient@40|
|`src/app/dashboard/inquiries/page.tsx`|43|getOrgContext@9, getFactoryInquiries@12, prisma.orgMembership.findMany@13|FactoryInquiriesClient@36|
|`src/app/dashboard/inventory/page.tsx`|88|auth@9, redirect@10, prisma.organization.findUnique@12, prisma.fabricInventoryItem.findMany@22|InventoryClient@81|
|`src/app/dashboard/invoices/[id]/edit/page.tsx`|84|auth@12, redirect@13, getInvoiceById@19, prisma.organization.findUnique@25|InvoiceForm@76|
|`src/app/dashboard/invoices/new/page.tsx`|82|auth@12, redirect@13, prisma.organization.findUnique@27, getNextInvoiceNumber@44|InvoiceForm@71|
|`src/app/dashboard/invoices/page.tsx`|143|auth@8, redirect@9, getInvoices@11|InvoicesPage@7|
|`src/app/dashboard/layout.tsx`|123|auth@19, redirect@20, prisma.user.findUnique@24, prisma.buyerProfile.findUnique@28, prisma.orgMembership.findFirst@32, prisma.teamInvite.findFirst@55, prisma.organization.findUnique@68, getSubscriptionAccess@87, prisma.inquiry.count@90, signOut@105|DashboardShell@109|
|`src/app/dashboard/loading.tsx`|36|—|DashboardLoading@1|
|`src/app/dashboard/merchandising/packing/[id]/edit/page.tsx`|66|auth@18, redirect@19, getOrgContextWithRole@21, prisma.packingList.findUnique@28, prisma.order.findMany@41|PackingListForm@58|
|`src/app/dashboard/merchandising/packing/[id]/page.tsx`|49|auth@18, redirect@19, getOrgContextWithRole@21, prisma.packingList.findUnique@23|PackingListDetailView@42|
|`src/app/dashboard/merchandising/packing/[id]/print/PrintPackingClient.tsx`|414|window.print@80|DownloadPackingReportModal@405|
|`src/app/dashboard/merchandising/packing/[id]/print/page.tsx`|48|auth@18, redirect@19, getOrgContextWithRole@21, prisma.packingList.findUnique@23|PrintPackingClient@42|
|`src/app/dashboard/merchandising/packing/new/page.tsx`|47|auth@18, redirect@19, getOrgContextWithRole@21, prisma.order.findMany@27|PackingListForm@39|
|`src/app/dashboard/merchandising/page.tsx`|180|getOrgContext@14, redirect@16, prisma.order.findMany@45|MerchandisingClient@164|
|`src/app/dashboard/merchandising/quotations/[id]/page.tsx`|62|getOrgContext@19, redirect@21, prisma.quotation.findUnique@24, prisma.auditLog.findMany@41|QuotationDetailClient@58|
|`src/app/dashboard/orders/[id]/BuyerPortalSection.tsx`|300|inviteBuyerToOrder@54, router.refresh@76, revokeBuyerAccess@89|BuyerPortalSection@30|
|`src/app/dashboard/orders/[id]/GenerateBuyerLinkButton.tsx`|93|inviteBuyerToOrder@23|GenerateBuyerLinkButton@7|
|`src/app/dashboard/orders/[id]/OrderDocumentsSection.tsx`|246|fetch@70, uploadOrderDocument@81, deleteOrderDocument@119|OrderDocumentsSection@49|
|`src/app/dashboard/orders/[id]/edit/EditOrderClient.tsx`|848|XLSX.read@73, XLSX.utils.sheet_to_json@75, updateOrder@334, router.push@340|EditOrderClient@158|
|`src/app/dashboard/orders/[id]/edit/page.tsx`|28|auth@7, redirect@8, getOrderById@13|EditOrderClient@22|
|`src/app/dashboard/orders/[id]/page.tsx`|365|auth@30, redirect@31, getOrgContextWithRole@34, prisma.order.findUnique@36, getBuyerAccessForOrder@63, prisma.orderVisibilityRule.findMany@70, prisma.orderVisibilityRule.findUnique@74|OrderDeleteButton@199, BuyerPortalSection@207, VisibilitySettingsPanel@212, OrderLineItemCard@306, OrderDocumentsSection@312|
|`src/app/dashboard/orders/loading.tsx`|32|—|OrdersLoading@1|
|`src/app/dashboard/orders/new/page.tsx`|861|XLSX.read@83, XLSX.utils.sheet_to_json@85, getRecentStageTemplatesOrDefaults@196, createOrder@358, router.push@364|OrderStageSelector@771|
|`src/app/dashboard/orders/page.tsx`|257|auth@25, redirect@26, getOrgContextWithRole@32, prisma.order.findMany@35, prisma.orderVisibilityRule.findMany@51|OrdersTableClient@211|
|`src/app/dashboard/page.tsx`|456|auth@22, redirect@23, getOrgContextWithRole@29, prisma.organization.findUnique@31, getStageDistribution@181, prisma.orderVisibilityRule.findMany@183|LogProgressButton@249, CompletedOrdersSection@453|
|`src/app/dashboard/progress/ProgressClient.tsx`|719|logProductionProgress@253, router.refresh@278|ProgressClient@16|
|`src/app/dashboard/progress/loading.tsx`|21|—|ProgressLoading@1|
|`src/app/dashboard/progress/page.tsx`|73|auth@8, redirect@9, prisma.organization.findUnique@12, getActiveOrdersWithLineItems@17, prisma.user.findMany@45|ProgressClient@65|
|`src/app/dashboard/settings/SettingsClient.tsx`|852|updateUserProfile@66, update@72, router.refresh@73, changePassword@82, updateOrganization@102, removeMember@117, cancelInviteAction@131, resendInvitation@144, inviteMember@166, fetch@272, updateOrgBankDetails@512|SettingsClient@11|
|`src/app/dashboard/settings/loading.tsx`|27|—|SettingsLoading@1|
|`src/app/dashboard/settings/notifications/page.tsx`|161|getOrgContextWithRole@21, redirect@24, prisma.notificationLog.findMany@27, prisma.order.findMany@37|NotificationsPage@20|
|`src/app/dashboard/settings/page.tsx`|80|auth@7, redirect@8, prisma.organization.findUnique@12, prisma.user.findUnique@15, prisma.orgMembership.findMany@18, prisma.teamInvite.findMany@39|SettingsClient@69|
|`src/app/dashboard/settings/stages/StageLibraryClient.tsx`|466|reorderStageTemplates@186, router.refresh@189, createStageTemplate@198, updateStageTemplate@218, deleteStageTemplate@234|StageLibraryClient@145|
|`src/app/dashboard/settings/stages/page.tsx`|36|getOrgContextWithRole@9, redirect@10, getStageTemplates@12|StageLibraryClient@32|
|`src/app/error.tsx`|52|—|ErrorBoundary@7|
|`src/app/forgot-password/page.tsx`|172|sendPasswordReset@21|ForgotPasswordPage@8|
|`src/app/invite-accept/page.tsx`|7|redirect@4|InviteAcceptPage@3|
|`src/app/invite-accepted/page.tsx`|34|router.push@14|InviteAcceptedPage@8|
|`src/app/invite-check/page.tsx`|100|auth@9, redirect@10, prisma.orgMembership.findFirst@16, prisma.buyerProfile.findUnique@28, prisma.teamInvite.findFirst@38, prisma.order.findUnique@67|BuyerInviteAcceptScreen@79, InviteAcceptScreen@89|
|`src/app/layout.tsx`|72|—|RootLayout@41|
|`src/app/not-found.tsx`|32|—|NotFound@4|
|`src/app/onboarding/actions.ts`|191|auth@28, prisma.buyerProfile.findUnique@32, prisma.orgMembership.findMany@39, prisma.teamInvite.findFirst@58, prisma.orgMembership.findFirst@80, prisma.$transaction@101, tx.organization.create@102, tx.orgMembership.create@110, tx.subscription.create@118, tx.stageTemplate.createMany@127, prisma.buyerProfile.upsert@167|getExistingOrganization@22, createOrganizationAction@73, createBuyerProfileAction@147|
|`src/app/onboarding/page.tsx`|347|getExistingOrganization@27, router.replace@29, createOrganizationAction@54, createBuyerProfileAction@69, router.push@80, signOut@99|OnboardingPage@9|
|`src/app/page.tsx`|697|—|SmoothScrollProvider@128, InteractivePreloader@130, HoodiePhotoScroll@354, WorkflowSection@489, AudienceSection@494, FeatureShowcase@499, BuyerInquirySection@504, DualModeSection@509, ProcessMarquee@514, DashboardPreview@594, SecuritySection@600, TrustedFactoriesSlideshow@606, PricingSection@611, FinalCTA@688, LandingFooter@693|
|`src/app/reset-password/page.tsx`|155|resetPassword@36, router.push@41|ResetPasswordPage@142|
|`src/app/sign-in/page.tsx`|309|signIn@37, router.push@47, router.refresh@48|GoogleSignInButton@187|
|`src/app/sign-up/page.tsx`|381|registerUser@45, signIn@57, router.push@64, router.refresh@67|GoogleSignInButton@207|
|`src/app/verify-email/page.tsx`|27|—|VerifyEmailPage@4|
|`src/auth.ts`|141|prisma.user.findUnique@45, prisma.orgMembership.findFirst@87|—|
|`src/components/BuyerInviteAcceptScreen.tsx`|209|acceptInviteAction@33, declineInviteAction@50|BuyerInviteAcceptScreen@18|
|`src/components/BuyerModeClient.tsx`|2237|acceptSharedOrder@140, declineSharedOrder@159, getOrderInvoicesAndDocs@175, updateExternalFactory@325, createExternalFactory@335, deleteExternalFactory@354, updateExternalOrder@429, createExternalOrder@453, updateExternalOrderStatus@488, logExternalTracking@532|InvoiceViewerModal@2225|
|`src/components/BuyerOrderInvoices.tsx`|91|—|InvoiceViewerModal@82|
|`src/components/CompletedOrdersSection.tsx`|541|—|CompletedOrdersSection@43|
|`src/components/CostingForm.tsx`|618|saveCostingSheet@129, router.push@168|CostingPDF@225|
|`src/components/CostingPDF.tsx`|897|—|—|
|`src/components/CurrencySelect.tsx`|576|—|CurrencySelect@33|
|`src/components/DashboardShell.tsx`|259|—|PortalToggle@100, MobileSidebar@150, SidebarNav@169, WorkspaceSwitcher@190, SubscriptionGate@249|
|`src/components/DownloadPackingReportModal.tsx`|269|pdf@55, savePackingListToOrderDocumentsAction@85|PackingListPDF@56|
|`src/components/FabricClient.tsx`|338|updateFabricQuantity@47, deleteFabricItem@63, createFabricItem@79|FabricClient@17|
|`src/components/GoogleSignInButton.tsx`|64|signIn@23|GoogleSignInButton@13|
|`src/components/HoodiePhotoScroll.tsx`|341|—|HoodiePhotoScroll@35|
|`src/components/InteractivePreloader.tsx`|192|—|InteractivePreloader@7|
|`src/components/InventoryClient.tsx`|1135|router.replace@84, updateFabricQuantity@188, deleteFabricItem@203, createFabricItem@220, updateYarnItem@272, addYarnItem@283, updateYarnQuantity@304, deleteYarnItem@329|InventoryClient@68|
|`src/components/InviteAcceptScreen.tsx`|254|acceptInviteAction@55, update@61, declineInviteAction@78|InviteAcceptScreen@30|
|`src/components/InviteAutoJoin.tsx`|26|router.replace@11|InviteAutoJoin@7|
|`src/components/InvoiceForm.tsx`|1203|updateInvoice@298, router.push@300, router.refresh@301, createInvoice@303, window.print@382|InvoicePDF@391, CurrencySelect@505|
|`src/components/InvoicePDF.tsx`|644|—|InvoicePDF@332|
|`src/components/InvoicePDF_old.tsx`|315|—|—|
|`src/components/InvoiceViewerModal.tsx`|352|window.print@62|InvoiceViewerModal@12|
|`src/components/LogProgressButton.tsx`|27|—|LogProgressModal@20|
|`src/components/LogProgressModal.tsx`|193|getActiveOrdersWithLineItems@29, logProductionProgress@65|LogProgressModal@14|
|`src/components/MerchandisingClient.tsx`|3298|router.replace@219, initializeOrderTaSchedule@269, router.refresh@292, logMilestoneProgress@299, applyCascadeShift@355, updateMilestoneOffset@379, createSampleRequest@396, dispatchSample@427, logBuyerReceipt@439, approveSample@450, rejectSample@463, createInquiry@480, createQuotation@513, acceptQuotationAndConvertToOrder@550, generateStyleBOM@574, generateMaterialRequisitions@614, createPackingList@627, addCartonSlabs@641, validatePackingList@667, generateExportPackage@678, fetch@2993|CommandCenterAlerts@765, Order360Modal@1062, SampleLifecycleHub@1368, DownloadPackingReportModal@3289|
|`src/components/MobileSidebar.tsx`|90|signOut@51|SidebarNav@84|
|`src/components/OrderDeleteButton.tsx`|82|deleteOrder@22, router.push@29, router.refresh@30|OrderDeleteButton@9|
|`src/components/OrderLineItemCard.tsx`|97|—|LogProgressModal@88|
|`src/components/OrderStageSelector.tsx`|371|—|OrderStageSelector@131|
|`src/components/OrdersTableClient.tsx`|425|—|OrdersTableClient@48|
|`src/components/PackingListDetailView.tsx`|454|finalisePackingListAction@73, router.refresh@78, unfinalisePackingListAction@102|DownloadPackingReportModal@445|
|`src/components/PackingListForm.tsx`|1234|savePackingList@310, router.push@334, finalisePackingListAction@393, router.refresh@401, unfinalisePackingListAction@426|PackingListForm@68|
|`src/components/PackingListPDF.tsx`|736|—|PackingListPDF@376|
|`src/components/PortalToggle.tsx`|94|router.push@36|PortalToggle@6|
|`src/components/ProcessMarquee.tsx`|112|—|ProcessMarquee@8|
|`src/components/QuotationDetailClient.tsx`|850|updateQuotationStatus@75, router.refresh@81, duplicateQuotation@88, router.push@95, addQuotationRevision@122, acceptQuotationAndConvertToOrder@161|QuotationDetailClient@40|
|`src/components/ScrollSequence.tsx`|213|—|ScrollSequence@12|
|`src/components/SidebarNav.tsx`|107|—|SidebarNav@26|
|`src/components/SmoothScrollProvider.tsx`|37|—|SmoothScrollProvider@6|
|`src/components/SubscriptionContext.tsx`|37|—|SubscriptionProvider@16, useSubscription@30|
|`src/components/SubscriptionGate.tsx`|89|—|SubscriptionGate@7|
|`src/components/TrustedFactoriesSlideshow.tsx`|539|—|TrustedFactoriesSlideshow@162|
|`src/components/VisibilitySettingsPanel.tsx`|607|createOrUpdateVisibilityRule@104, previewOrderAsRole@132|VisibilitySettingsPanel@46|
|`src/components/WorkspaceSwitcher.tsx`|178|update@60|WorkspaceSwitcher@21|
|`src/components/costing/ConvertToInvoiceButton.tsx`|124|convertCostingToInvoice@31, router.push@34|ConvertToInvoiceButton@17|
|`src/components/costing/CostingForm.tsx`|1520|fetch@36, saveCostingSheet@507, router.push@510, router.refresh@511, router.back@525|CostingForm@81|
|`src/components/landing/AudienceSection.tsx`|145|—|AudienceSection@82|
|`src/components/landing/BuyerInquirySection.tsx`|165|—|BuyerInquirySection@48|
|`src/components/landing/DashboardPreview.tsx`|111|—|DashboardPreview@30|
|`src/components/landing/DualModeSection.tsx`|179|—|DualModeSection@42|
|`src/components/landing/FeatureShowcase.tsx`|380|—|FeatureShowcase@334|
|`src/components/landing/FinalCTA.tsx`|84|—|FinalCTA@22|
|`src/components/landing/LandingFooter.tsx`|114|—|LandingFooter@18|
|`src/components/landing/PricingSection.tsx`|194|—|PricingSection@40|
|`src/components/landing/SecuritySection.tsx`|164|—|SecuritySection@51|
|`src/components/landing/WorkflowSection.tsx`|126|—|WorkflowSection@41|
|`src/components/merchandising/CommandCenterAlerts.tsx`|208|getMerchandisingCommandCenterAlerts@31|CommandCenterAlerts@24|
|`src/components/merchandising/Order360Modal.tsx`|984|getOrder360View@62, updateOrderMerchandisingStatus@75, toggleMilestoneBlocker@105, updateMilestoneDateWithReason@124|Order360Modal@40|
|`src/components/merchandising/SampleDetailModal.tsx`|1552|getSampleDetail@118, startSampleDevelopment@137, markSampleReadyForDispatch@149, dispatchSampleWithTracking@166, logSampleDelivery@184, reviewSampleByBuyer@197, performInternalReview@218, createSampleRevision@239, releaseSampleToProduction@256, toggleSampleHold@268, updateSampleMeasurements@309, addSampleTaskRequest@325, toggleSampleTaskStatus@342, addSampleComment@353|SampleRevisionCompareModal@1543|
|`src/components/merchandising/SampleLifecycleHub.tsx`|492|getSampleAnalytics@65, startSampleDevelopment@71, logSampleDelivery@82, releaseSampleToProduction@93|SampleDetailModal@471, SampleRevisionCompareModal@483|
|`src/components/merchandising/SampleRevisionCompareModal.tsx`|271|compareSampleRevisions@40|SampleRevisionCompareModal@26|
|`src/components/ui/button.tsx`|59|—|—|
|`src/lib/activity.ts`|52|prisma.user.findUnique@15, prisma.notificationLog.create@37|logActivity@3|
|`src/lib/auth-helpers.ts`|48|auth@6, prisma.organization.findUnique@11, prisma.orgMembership.findFirst@15, getOrgContext@40|getOrgContext@5, getOrgContextWithRole@39, requireOwner@43|
|`src/lib/buyer-context.ts`|47|prisma.buyerProfile.findUnique@4, prisma.organization.findUnique@10, prisma.user.findUnique@19, prisma.buyerProfile.upsert@25|getOrCreateBuyerContext@3|
|`src/lib/currencies.ts`|163|—|getStoredCustomCurrencies@71, saveStoredCustomCurrency@93, deleteStoredCustomCurrency@126, findCurrency@140|
|`src/lib/default-stages.ts`|27|—|—|
|`src/lib/email-templates.ts`|416|—|buyerInviteEmail@100, inviteResendEmail@147, progressUpdateEmail@163, orderUpdatedEmail@253, teamInviteEmail@305, paymentReceiptEmail@345|
|`src/lib/fetcher.ts`|14|fetch@6|—|
|`src/lib/lemonsqueezy.ts`|9|—|configureLemonSqueezy@3|
|`src/lib/prisma.ts`|53|—|—|
|`src/lib/r2.ts`|166|—|isR2Configured@10, uploadBufferToR2@33, getPresignedUploadUrl@70, getPresignedDownloadUrl@103, getR2PublicUrl@135, deleteFromR2@148|
|`src/lib/relativeTime.ts`|36|—|relativeTime@11|
|`src/lib/send-email.ts`|74|prisma.notificationLog.create@36|sendEmail@8|
|`src/lib/subscription-gate.ts`|100|prisma.subscription.findUnique@9|getSubscriptionAccess@32|
|`src/lib/subscription.ts`|55|prisma.subscription.findUnique@4|getSubscriptionAccess@3|
|`src/lib/utils.ts`|7|—|cn@4|
|`src/proxy.ts`|84|auth@4|—|
|`src/types/next-auth.d.ts`|36|—|—|

### No import path from detected application entries

`src/app/actions/fabric.ts`, `src/app/dashboard/orders/[id]/GenerateBuyerLinkButton.tsx`, `src/components/CostingForm.tsx`, `src/components/FabricClient.tsx`, `src/components/InviteAutoJoin.tsx`, `src/components/InvoicePDF_old.tsx`, `src/components/ScrollSequence.tsx`, `src/components/ui/button.tsx`, `src/lib/subscription.ts`, `src/lib/utils.ts`, `src/types/next-auth.d.ts`. Declarations can load via tsconfig. This list is a review aid, not a removal list.

## Appendix B · Server action cross-reference

Caller paths are relative to src. First direct named call per file, including internal delegation. Callback references, form bindings and aliases may be missed. Guard and storage columns show direct calls only. A blank guard may mean delegation.

|Action and definition|Context or gate|Storage operations|Caller|
|---|---|---|---|
|`actions/activity.ts:5 logClientActivity`|auth@6|—|`app/dashboard/costing/[id]/print/PrintCostingClient.tsx:39`|
|`actions/audit.ts:8 recordAuditEvent`|—|prisma.auditLog.create@21|`app/actions/bom.ts:115`, `app/actions/export-packing.ts:279`, `app/actions/merchandising.ts:737`, `app/actions/quotation.ts:45`, `app/actions/sample.ts:113`, `app/actions/t-and-a.ts:72`, `app/actions/ta.ts:107`|
|`actions/audit.ts:41 getAuditLogsForEntity`|getOrgContext@46|prisma.auditLog.findMany@49|—|
|`actions/billing.ts:8 createCheckoutSession`|getOrgContextWithRole@11|—|`app/dashboard/billing/page.tsx:74`|
|`actions/billing.ts:53 createCustomerPortalSession`|getOrgContextWithRole@56|—|`app/dashboard/billing/page.tsx:49`, `app/dashboard/billing/success/SuccessClient.tsx:70`|
|`actions/bom.ts:9 generateStyleBOM`|getOrgContext@26|prisma.styleBOM.create@99|`components/MerchandisingClient.tsx:574`|
|`actions/bom.ts:133 generateMaterialRequisitions`|getOrgContext@134|prisma.styleBOM.findUnique@140, prisma.$transaction@165, tx.materialRequisition.create@173|`components/MerchandisingClient.tsx:614`|
|`actions/bom.ts:215 updateRequisitionStatus`|getOrgContext@219|prisma.materialRequisition.update@225|—|
|`actions/bom.ts:248 getBOMsForOrganization`|getOrgContext@249|prisma.styleBOM.findMany@252, prisma.materialRequisition.findMany@261|—|
|`actions/bom.ts:273 updateRequisitionItemReceipt`|getOrgContext@277|prisma.requisitionItem.findUnique@287, prisma.$transaction@302, tx.requisitionItem.update@304, tx.materialRequisition.update@329|—|
|`actions/buyer.ts:12 inviteBuyerToOrder`|getOrgContextWithRole@17, getSubscriptionAccess@19|prisma.order.findFirst@28, prisma.buyerProfile.findFirst@38, prisma.user.findUnique@43, prisma.buyerProfile.create@47, prisma.orderBuyerAccess.upsert@60, prisma.teamInvite.create@106|`app/dashboard/orders/[id]/BuyerPortalSection.tsx:54`, `app/dashboard/orders/[id]/GenerateBuyerLinkButton.tsx:23`|
|`actions/buyer.ts:145 acceptBuyerInvite`|—|prisma.teamInvite.findUnique@150, prisma.orderBuyerAccess.upsert@158, prisma.teamInvite.update@176|—|
|`actions/buyer.ts:182 getBuyerAccessForOrder`|getOrgContextWithRole@183|prisma.orderBuyerAccess.findMany@186, prisma.teamInvite.findMany@194|`app/dashboard/orders/[id]/page.tsx:63`|
|`actions/buyer.ts:228 revokeBuyerAccess`|getOrgContextWithRole@229|prisma.orderBuyerAccess.delete@235|`app/dashboard/orders/[id]/BuyerPortalSection.tsx:89`|
|`actions/buyer.ts:249 notifyBuyersOfProgress`|—|prisma.orderBuyerAccess.findMany@251, prisma.notificationLog.findFirst@263|`app/actions/progress.ts:200`|
|`actions/buyer.ts:300 notifyBuyersOfOrderUpdate`|—|prisma.orderBuyerAccess.findMany@302, prisma.notificationLog.findFirst@314|`app/actions/order.ts:392`|
|`actions/buyer.ts:351 saveBuyerProfileAction`|auth@360|prisma.buyerProfile.upsert@372, prisma.user.update@398|`app/buyer-portal/BuyerPortalClient.tsx:196`, `app/buyer/onboarding/page.tsx:45`|
|`actions/buyer.ts:415 getBuyerProfileAction`|auth@416|prisma.buyerProfile.findUnique@419|—|
|`actions/buyer.ts:428 getSharedOrdersForBuyer`|auth@429|prisma.orderBuyerAccess.updateMany@438, prisma.orderBuyerAccess.findMany@443|—|
|`actions/buyer.ts:485 acceptSharedOrder`|auth@486|prisma.orderBuyerAccess.findUnique@491, prisma.buyerProfile.upsert@506, prisma.orderBuyerAccess.update@518|`app/buyer-portal/BuyerPortalClient.tsx:89`, `components/BuyerModeClient.tsx:140`|
|`actions/buyer.ts:549 declineSharedOrder`|auth@550|prisma.orderBuyerAccess.findUnique@555, prisma.orderBuyerAccess.update@568|`app/buyer-portal/BuyerPortalClient.tsx:105`, `components/BuyerModeClient.tsx:159`|
|`actions/buyer.ts:586 getOrderInvoicesAndDocs`|auth@587|prisma.order.findUnique@596, prisma.orderBuyerAccess.findFirst@608, prisma.invoiceRecord.findMany@627|`components/BuyerModeClient.tsx:175`|
|`actions/costing.ts:8 saveCostingSheet`|getOrgContext@9|prisma.costingSheet.update@16, prisma.costingSheet.count@24, prisma.costingSheet.create@35|`components/CostingForm.tsx:129`, `components/costing/CostingForm.tsx:507`|
|`actions/costing.ts:60 convertCostingToInvoice`|getOrgContext@61|prisma.costingSheet.findUnique@64, prisma.invoiceRecord.count@85, prisma.invoiceRecord.create@115, prisma.costingSheet.update@129|`components/costing/ConvertToInvoiceButton.tsx:31`|
|`actions/documents.ts:18 uploadOrderDocument`|auth@27, getOrgContextWithRole@32|prisma.order.findUnique@34, prisma.orderDocument.create@44|`app/dashboard/orders/[id]/OrderDocumentsSection.tsx:81`|
|`actions/documents.ts:80 deleteOrderDocument`|auth@81, getOrgContextWithRole@86|prisma.orderDocument.findUnique@88, prisma.orderDocument.delete@101|`app/dashboard/orders/[id]/OrderDocumentsSection.tsx:119`|
|`actions/documents.ts:118 getOrderDocumentsWithUrls`|auth@119|prisma.orderDocument.findMany@125|—|
|`actions/export-packing.ts:71 savePackingList`|getOrgContext@72|prisma.order.findUnique@90, prisma.packingList.findUnique@105, prisma.packingList.count@123, prisma.$transaction@182, tx.packingList.update@187, tx.cartonItem.deleteMany@216, tx.packingList.create@218, tx.cartonItem.create@250|`app/actions/export-packing.ts:668`, `components/PackingListForm.tsx:310`|
|`actions/export-packing.ts:321 finalisePackingListAction`|getOrgContext@322|prisma.packingList.findUnique@335, prisma.packingList.update@363|`app/actions/export-packing.ts:720`, `components/PackingListDetailView.tsx:73`, `components/PackingListForm.tsx:393`|
|`actions/export-packing.ts:405 unfinalisePackingListAction`|getOrgContext@406|prisma.packingList.findUnique@415, prisma.packingList.update@423|`components/PackingListDetailView.tsx:102`, `components/PackingListForm.tsx:426`|
|`actions/export-packing.ts:461 deletePackingListAction`|getOrgContext@462|prisma.packingList.findUnique@469, prisma.packingList.delete@481|—|
|`actions/export-packing.ts:511 getPackingListById`|getOrgContext@512|prisma.packingList.findUnique@515|—|
|`actions/export-packing.ts:550 getOrdersForPackingAction`|getOrgContext@551|prisma.order.findMany@554|—|
|`actions/export-packing.ts:577 savePackingListToOrderDocumentsAction`|getOrgContext@586|prisma.order.findUnique@589, prisma.orderDocument.create@635|`components/DownloadPackingReportModal.tsx:85`|
|`actions/export-packing.ts:661 createPackingList`|—|—|`components/MerchandisingClient.tsx:627`|
|`actions/export-packing.ts:677 addCartonSlabs`|—|prisma.packingList.findUnique@709|`components/MerchandisingClient.tsx:641`|
|`actions/export-packing.ts:719 validatePackingList`|—|—|`components/MerchandisingClient.tsx:667`|
|`actions/export-packing.ts:723 generateExportPackage`|getOrgContext@730|prisma.packingList.findUnique@736, prisma.exportDocumentPackage.count@752, prisma.exportDocumentPackage.create@755|`components/MerchandisingClient.tsx:678`|
|`actions/export-packing.ts:787 getPackingListsForOrganization`|getOrgContext@788|prisma.packingList.findMany@791|—|
|`actions/inquiry.ts:20 lookupFactoryByOwnerEmail`|auth@30|prisma.orgMembership.findFirst@41|`app/buyer-portal/inquiries/new/NewInquiryClient.tsx:238`|
|`actions/inquiry.ts:116 createOrUpdateDraftInquiry`|auth@166|prisma.user.findUnique@171, prisma.inquiry.findUnique@210, prisma.$transaction@223, tx.inquiry.update@224, tx.inquiryRecipient.create@252, tx.inquiryRecipient.delete@265, tx.inquiryStyle.deleteMany@273, tx.inquiryStyle.createMany@274, tx.inquiryAttachment.deleteMany@302, tx.inquiryAttachment.createMany@303, tx.inquiryActivityEvent.create@316, tx.inquiry.create@341|`app/buyer-portal/inquiries/new/NewInquiryClient.tsx:417`|
|`actions/inquiry.ts:452 submitInquiry`|auth@453|prisma.inquiry.findUnique@459, prisma.$transaction@485, tx.inquiry.update@486, tx.inquiryRecipient.updateMany@495, tx.inquiryActivityEvent.create@503, tx.notificationLog.create@521|`app/buyer-portal/inquiries/new/NewInquiryClient.tsx:452`|
|`actions/inquiry.ts:550 getBuyerInquiries`|auth@551|prisma.inquiry.findMany@556|`app/buyer-portal/inquiries/page.tsx:20`|
|`actions/inquiry.ts:606 getBuyerInquiryById`|auth@607|prisma.inquiry.findUnique@611|`app/buyer-portal/inquiries/[id]/page.tsx:15`|
|`actions/inquiry.ts:747 buyerRequestSupplierChanges`|auth@754|prisma.inquiryRecipient.findUnique@758, prisma.$transaction@777, tx.inquiryRecipient.update@779, tx.inquirySupplierResponse.update@787, tx.inquiryComment.create@804, tx.inquiryActivityEvent.create@817|`app/buyer-portal/inquiries/[id]/BuyerInquiryDetailClient.tsx:165`|
|`actions/inquiry.ts:844 buyerAcceptSupplierResponse`|auth@848|prisma.inquiryRecipient.findUnique@852, prisma.$transaction@871, tx.inquiryRecipient.update@873, tx.inquirySupplierResponse.update@881, tx.inquiry.update@889, tx.inquiryComment.create@898, tx.inquiryActivityEvent.create@911|`app/buyer-portal/inquiries/[id]/BuyerInquiryDetailClient.tsx:120`|
|`actions/inquiry.ts:942 getFactoryInquiries`|getOrgContext@947|prisma.inquiryRecipient.findMany@967, prisma.inquiry.findMany@987|`app/dashboard/inquiries/page.tsx:12`|
|`actions/inquiry.ts:1066 getFactoryInquiryWorkspace`|getOrgContext@1067|prisma.inquiryRecipient.findFirst@1071, prisma.inquiry.findUnique@1097, prisma.inquiryRecipient.create@1111, prisma.inquiryRecipient.update@1140, prisma.inquiryActivityEvent.findMany@1150, prisma.costingSheet.findMany@1159, prisma.quotation.findMany@1176|`app/dashboard/inquiries/[id]/page.tsx:17`|
|`actions/inquiry.ts:1219 assignInquiryRecipient`|getOrgContext@1223|prisma.inquiryRecipient.findUnique@1229, prisma.user.findUnique@1238, prisma.$transaction@1249, tx.inquiryRecipient.update@1250, tx.inquiryActivityEvent.create@1260|`app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:179`|
|`actions/inquiry.ts:1285 saveSupplierResponseDraft`|getOrgContext@1300|prisma.inquiryRecipient.findUnique@1303, prisma.$transaction@1318, tx.inquiryRecipient.update@1320, tx.inquirySupplierResponse.update@1328, tx.inquirySupplierResponse.create@1346|`app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:226`|
|`actions/inquiry.ts:1377 submitSupplierResponseForApproval`|getOrgContext@1380|prisma.inquiryRecipient.findUnique@1383, prisma.$transaction@1399, tx.inquiryRecipient.update@1400, tx.inquiryActivityEvent.create@1407|`app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:245`|
|`actions/inquiry.ts:1431 approveAndSubmitSupplierResponse`|getOrgContext@1435|prisma.inquiryRecipient.findUnique@1441, prisma.$transaction@1458, tx.inquirySupplierResponse.update@1460, tx.inquiryRecipient.update@1472, tx.inquiry.update@1483, tx.inquiryActivityEvent.create@1491, tx.notificationLog.create@1512|`app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:265`|
|`actions/inquiry.ts:1536 declineInquiryRecipient`|getOrgContext@1541|prisma.inquiryRecipient.findUnique@1547, prisma.$transaction@1556, tx.inquiryRecipient.update@1557, tx.inquiryActivityEvent.create@1566, tx.inquiryComment.create@1582|`app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:287`|
|`actions/inquiry.ts:1606 addInquiryComment`|auth@1612, getOrgContext@1636|prisma.inquiry.findUnique@1616, prisma.inquiryComment.create@1641|`app/buyer-portal/inquiries/[id]/BuyerInquiryDetailClient.tsx:212`, `app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:333`|
|`actions/inquiry.ts:1662 convertInquiryToOrder`|auth@1663|prisma.inquiry.findUnique@1667, prisma.order.count@1697, prisma.$transaction@1700, tx.order.create@1706, tx.orderLineItem.create@1721, tx.orderBuyerAccess.upsert@1739, tx.inquiry.update@1758, tx.inquiryActivityEvent.create@1766|`app/buyer-portal/inquiries/[id]/BuyerInquiryDetailClient.tsx:195`, `app/dashboard/inquiries/[id]/FactoryInquiryWorkspaceClient.tsx:315`|
|`actions/inventory.ts:12 getFabricItems`|getOrgContext@13|prisma.fabricInventoryItem.findMany@15|—|
|`actions/inventory.ts:21 createFabricItem`|getOrgContext@22|prisma.fabricInventoryItem.create@36|`components/FabricClient.tsx:79`, `components/InventoryClient.tsx:220`|
|`actions/inventory.ts:53 updateFabricQuantity`|getOrgContext@54|prisma.fabricInventoryItem.findUnique@59, prisma.fabricInventoryItem.update@68|`components/FabricClient.tsx:47`, `components/InventoryClient.tsx:188`|
|`actions/inventory.ts:80 deleteFabricItem`|getOrgContext@81|prisma.fabricInventoryItem.findUnique@86, prisma.fabricInventoryItem.delete@95|`components/FabricClient.tsx:63`, `components/InventoryClient.tsx:203`|
|`actions/inventory.ts:123 addYarnItem`|getOrgContext@134|prisma.yarnInventoryItem.create@145|`components/InventoryClient.tsx:283`|
|`actions/inventory.ts:167 updateYarnQuantity`|getOrgContext@176|prisma.yarnInventoryItem.findUnique@185, prisma.yarnInventoryItem.update@204|`components/InventoryClient.tsx:304`|
|`actions/inventory.ts:216 updateYarnItem`|getOrgContext@228|prisma.yarnInventoryItem.findUnique@233, prisma.yarnInventoryItem.update@242|`components/InventoryClient.tsx:272`|
|`actions/inventory.ts:264 deleteYarnItem`|getOrgContext@265|prisma.yarnInventoryItem.findUnique@270, prisma.yarnInventoryItem.delete@279|`components/InventoryClient.tsx:329`|
|`actions/invite.ts:6 acceptInviteAction`|auth@7|prisma.teamInvite.findUnique@12, prisma.teamInvite.update@21, prisma.buyerProfile.upsert@33, prisma.orderBuyerAccess.upsert@49, prisma.buyerProfile.findUnique@77, prisma.orgMembership.upsert@83|`components/BuyerInviteAcceptScreen.tsx:33`, `components/InviteAcceptScreen.tsx:55`|
|`actions/invite.ts:112 declineInviteAction`|auth@113|prisma.teamInvite.findUnique@117, prisma.teamInvite.update@124, prisma.orgMembership.deleteMany@132|`components/BuyerInviteAcceptScreen.tsx:50`, `components/InviteAcceptScreen.tsx:78`|
|`actions/invoices.ts:10 getNextInvoiceNumber`|getOrgContext@11|prisma.invoiceRecord.count@14|`app/actions/invoices.ts:68`, `app/dashboard/invoices/new/page.tsx:44`|
|`actions/invoices.ts:23 getInvoices`|getOrgContext@24|prisma.invoiceRecord.findMany@26|`app/dashboard/invoices/page.tsx:11`|
|`actions/invoices.ts:35 getInvoiceById`|getOrgContext@36|prisma.invoiceRecord.findUnique@38|`app/dashboard/invoices/[id]/edit/page.tsx:19`|
|`actions/invoices.ts:50 createInvoice`|getOrgContext@67|prisma.invoiceRecord.create@80|`components/InvoiceForm.tsx:303`|
|`actions/invoices.ts:116 updateInvoice`|getOrgContext@134|prisma.invoiceRecord.findUnique@136, prisma.invoiceRecord.update@154|`components/InvoiceForm.tsx:298`|
|`actions/invoices.ts:189 getBuyerInvoiceById`|auth@190|prisma.invoiceRecord.findUnique@193, prisma.orderBuyerAccess.findFirst@204|—|
|`actions/merchandising.ts:206 getMerchandisingDashboardMetrics`|getOrgContext@207|prisma.order.findMany@214, prisma.orderTaSchedule.findMany@227, prisma.sampleRequest.findMany@231, prisma.styleBOM.findMany@235, prisma.materialRequisition.findMany@239, prisma.packingList.findMany@243|—|
|`actions/merchandising.ts:324 getMerchandisingCommandCenterAlerts`|getOrgContext@325|prisma.order.findMany@347|`components/merchandising/CommandCenterAlerts.tsx:31`|
|`actions/merchandising.ts:496 getOrder360View`|getOrgContext@497|prisma.order.findUnique@500, prisma.quotation.findMany@567, prisma.costingSheet.findMany@579, prisma.auditLog.findMany@585|`components/merchandising/Order360Modal.tsx:62`|
|`actions/merchandising.ts:706 updateOrderMerchandisingStatus`|getOrgContext@713|prisma.order.findUnique@719, prisma.order.update@727|`components/merchandising/Order360Modal.tsx:75`|
|`actions/merchandising.ts:759 toggleMilestoneBlocker`|getOrgContext@764|prisma.milestoneExecution.findUnique@770, prisma.milestoneExecution.update@779|`components/merchandising/Order360Modal.tsx:105`|
|`actions/merchandising.ts:806 updateMilestoneDateWithReason`|getOrgContext@812|prisma.milestoneExecution.findUnique@818, prisma.milestoneExecution.update@841|`components/merchandising/Order360Modal.tsx:124`|
|`actions/order.ts:119 createOrder`|getOrgContext@120, getSubscriptionAccess@138|prisma.$transaction@145, tx.order.create@146, tx.orderLineItem.create@171, tx.orderStage.createMany@188|`app/dashboard/orders/new/page.tsx:358`|
|`actions/order.ts:215 getOrders`|getOrgContext@216|prisma.order.findMany@218|—|
|`actions/order.ts:234 getOrderById`|getOrgContextWithRole@235|prisma.order.findUnique@238, prisma.orderVisibilityRule.findUnique@260|`app/dashboard/orders/[id]/edit/page.tsx:13`|
|`actions/order.ts:290 updateOrder`|getOrgContext@291|prisma.order.findUnique@300, prisma.$transaction@323, tx.order.update@324, tx.orderLineItem.deleteMany@339, tx.orderLineItem.create@353|`app/dashboard/orders/[id]/edit/EditOrderClient.tsx:334`|
|`actions/order.ts:408 deleteOrder`|getOrgContext@409|prisma.orgMembership.findUnique@411, prisma.$transaction@425, tx.order.update@426, tx.orderLineItem.updateMany@430|`components/OrderDeleteButton.tsx:22`|
|`actions/portal.ts:28 createExternalFactory`|requireOwner@37|prisma.externalFactory.create@43|`components/BuyerModeClient.tsx:335`|
|`actions/portal.ts:62 updateExternalFactory`|requireOwner@72|prisma.externalFactory.findFirst@74, prisma.externalFactory.update@79|`components/BuyerModeClient.tsx:325`|
|`actions/portal.ts:98 deleteExternalFactory`|requireOwner@100|prisma.externalFactory.findFirst@102, prisma.externalFactory.delete@107|`components/BuyerModeClient.tsx:354`|
|`actions/portal.ts:118 getExternalFactories`|requireOwner@120|prisma.externalFactory.findMany@121|—|
|`actions/portal.ts:140 createExternalOrder`|requireOwner@154|prisma.externalFactory.findFirst@160, prisma.externalOrder.create@165|`components/BuyerModeClient.tsx:453`|
|`actions/portal.ts:190 updateExternalOrder`|requireOwner@206|prisma.externalOrder.findFirst@208, prisma.externalOrder.update@213|`components/BuyerModeClient.tsx:429`|
|`actions/portal.ts:238 updateExternalOrderStatus`|requireOwner@243|prisma.externalOrder.findFirst@245, prisma.externalOrder.update@250|`components/BuyerModeClient.tsx:488`|
|`actions/portal.ts:262 deleteExternalOrder`|requireOwner@264|prisma.externalOrder.findFirst@266, prisma.externalOrder.delete@271|—|
|`actions/portal.ts:282 logExternalTracking`|requireOwner@291|prisma.externalOrder.findFirst@297, prisma.externalOrderTracking.create@302, prisma.externalOrder.update@315|`components/BuyerModeClient.tsx:532`|
|`actions/portal.ts:328 getExternalOrders`|requireOwner@330|prisma.externalOrder.findMany@332|—|
|`actions/portal.ts:356 createOrUpdateVisibilityRule`|requireOwner@367|prisma.order.findFirst@369, prisma.orderVisibilityRule.upsert@376|`components/VisibilitySettingsPanel.tsx:104`|
|`actions/portal.ts:412 getVisibilityRule`|requireOwner@417|prisma.orderVisibilityRule.findUnique@420|—|
|`actions/portal.ts:435 getVisibilityRulesForOrder`|requireOwner@437|prisma.orderVisibilityRule.findMany@439|—|
|`actions/portal.ts:455 applyVisibilityFiltering`|—|—|`app/actions/order.ts:286`, `app/actions/portal.ts:535`|
|`actions/portal.ts:501 previewOrderAsRole`|requireOwner@506|prisma.order.findUnique@510, prisma.orderVisibilityRule.findUnique@523|`components/VisibilitySettingsPanel.tsx:132`|
|`actions/progress.ts:9 getStageDistribution`|getOrgContext@10|prisma.order.findMany@12|`app/dashboard/page.tsx:181`|
|`actions/progress.ts:94 validateProgressLog`|—|prisma.orderStage.findUnique@105, prisma.orderStage.findMany@113|`app/actions/progress.ts:174`|
|`actions/progress.ts:150 logProductionProgress`|getOrgContextWithRole@158|prisma.orderLineItem.findUnique@163, prisma.stageProgressLog.create@186|`app/dashboard/progress/ProgressClient.tsx:253`, `components/LogProgressModal.tsx:65`|
|`actions/progress.ts:219 getActiveOrdersWithLineItems`|getOrgContextWithRole@220|prisma.order.findMany@223, prisma.orderVisibilityRule.findMany@243|`app/dashboard/progress/page.tsx:17`, `components/LogProgressModal.tsx:29`|
|`actions/progress.ts:272 getOrderProgressData`|getOrgContext@273|prisma.order.findUnique@275|—|
|`actions/quotation.ts:10 createInquiry`|getOrgContext@19|prisma.inquiry.create@30|`components/MerchandisingClient.tsx:480`|
|`actions/quotation.ts:63 createQuotation`|getOrgContext@82|prisma.$transaction@97, tx.quotation.create@98, tx.quotationRevision.create@118, tx.quotationSlab.createMany@140, tx.inquiry.update@145|`components/MerchandisingClient.tsx:513`|
|`actions/quotation.ts:172 updateQuotationStatus`|getOrgContext@176|prisma.quotation.findUnique@182, prisma.quotation.update@192|`components/QuotationDetailClient.tsx:75`|
|`actions/quotation.ts:216 addQuotationRevision`|getOrgContext@228|prisma.quotation.findUnique@234, prisma.$transaction@244, tx.quotationRevision.create@245, tx.quotationSlab.createMany@268, tx.quotation.update@272|`components/QuotationDetailClient.tsx:122`|
|`actions/quotation.ts:300 duplicateQuotation`|getOrgContext@301|prisma.quotation.findUnique@307, prisma.quotation.count@322, prisma.$transaction@327, tx.quotation.create@328, tx.quotationRevision.create@349, tx.quotationSlab.createMany@373|`components/QuotationDetailClient.tsx:88`|
|`actions/quotation.ts:401 acceptQuotationAndConvertToOrder`|getOrgContext@410|prisma.quotation.findUnique@420, prisma.$transaction@463, tx.order.create@465, tx.quotation.update@491, tx.styleBOM.create@512, tx.sampleRequest.updateMany@556|`components/MerchandisingClient.tsx:550`, `components/QuotationDetailClient.tsx:161`|
|`actions/quotation.ts:599 getQuotationsForOrganization`|getOrgContext@600|prisma.inquiry.findMany@603, prisma.quotation.findMany@608|—|
|`actions/recordBuyerView.ts:9 recordBuyerView`|—|prisma.order.update@13|`app/buyer-portal/BuyerPortalClient.tsx:178`|
|`actions/sample.ts:13 createSampleRequest`|getOrgContext@51|prisma.sampleRequest.count@62, prisma.$transaction@65, tx.sampleRequest.create@66, tx.sampleRevision.create@97|`components/MerchandisingClient.tsx:396`|
|`actions/sample.ts:140 startSampleDevelopment`|getOrgContext@141|prisma.sampleRequest.findUnique@147, prisma.$transaction@159, tx.sampleRevision.update@160, tx.sampleRequest.update@168|`components/merchandising/SampleDetailModal.tsx:137`, `components/merchandising/SampleLifecycleHub.tsx:71`|
|`actions/sample.ts:192 performInternalReview`|getOrgContext@208|prisma.sampleRequest.findUnique@214, prisma.$transaction@235, tx.sampleRevision.update@236, tx.sampleRequest.update@244|`components/merchandising/SampleDetailModal.tsx:218`|
|`actions/sample.ts:271 markSampleReadyForDispatch`|getOrgContext@272|prisma.sampleRequest.findUnique@278, prisma.$transaction@290, tx.sampleRevision.update@291, tx.sampleRequest.update@295|`components/merchandising/SampleDetailModal.tsx:149`|
|`actions/sample.ts:312 dispatchSampleWithTracking`|getOrgContext@324|prisma.sampleRequest.findUnique@334, prisma.$transaction@349, tx.sampleRevision.update@350, tx.sampleRequest.update@363, tx.milestoneExecution.findFirst@380, tx.milestoneExecution.update@388|`app/actions/sample.ts:427`, `components/merchandising/SampleDetailModal.tsx:166`|
|`actions/sample.ts:423 dispatchSample`|—|—|`components/MerchandisingClient.tsx:427`|
|`actions/sample.ts:434 logSampleDelivery`|getOrgContext@443|prisma.sampleRequest.findUnique@449, prisma.$transaction@463, tx.sampleRevision.update@464, tx.sampleRequest.update@475|`app/actions/sample.ts:501`, `components/merchandising/SampleDetailModal.tsx:184`, `components/merchandising/SampleLifecycleHub.tsx:82`|
|`actions/sample.ts:500 logBuyerReceipt`|—|—|`components/MerchandisingClient.tsx:439`|
|`actions/sample.ts:508 reviewSampleByBuyer`|getOrgContext@521|prisma.sampleRequest.findUnique@524, prisma.$transaction@541, tx.sampleRevision.update@542, tx.sampleRequest.update@552, tx.milestoneExecution.update@572, tx.milestoneExecution.findFirst@582, tx.sampleRevision.create@645|`app/actions/sample.ts:687`, `components/merchandising/SampleDetailModal.tsx:197`|
|`actions/sample.ts:686 approveSample`|—|—|`components/MerchandisingClient.tsx:450`|
|`actions/sample.ts:690 rejectSample`|—|—|`components/MerchandisingClient.tsx:463`|
|`actions/sample.ts:706 createSampleRevision`|getOrgContext@718|prisma.sampleRequest.findUnique@724, prisma.$transaction@736, tx.sampleRequest.update@737, tx.sampleRevision.create@745|`components/merchandising/SampleDetailModal.tsx:239`|
|`actions/sample.ts:784 updateSampleMeasurements`|getOrgContext@799|prisma.sampleRequest.findUnique@805, prisma.$transaction@817, tx.sampleRequest.update@818, tx.sampleRevision.update@827|`components/merchandising/SampleDetailModal.tsx:309`|
|`actions/sample.ts:858 addSampleTaskRequest`|getOrgContext@867|prisma.sampleRequest.findUnique@870, prisma.sampleRequest.update@889|`components/merchandising/SampleDetailModal.tsx:325`|
|`actions/sample.ts:901 toggleSampleTaskStatus`|getOrgContext@902|prisma.sampleRequest.findUnique@905, prisma.sampleRequest.update@922|`components/merchandising/SampleDetailModal.tsx:342`|
|`actions/sample.ts:938 addSampleComment`|getOrgContext@942|prisma.sampleRequest.findUnique@947, prisma.sampleRequest.update@966|`components/merchandising/SampleDetailModal.tsx:353`|
|`actions/sample.ts:982 releaseSampleToProduction`|getOrgContext@983|prisma.sampleRequest.findUnique@989, prisma.$transaction@1004, tx.sampleRequest.update@1005, tx.order.update@1018|`components/merchandising/SampleDetailModal.tsx:256`, `components/merchandising/SampleLifecycleHub.tsx:93`|
|`actions/sample.ts:1052 toggleSampleHold`|getOrgContext@1053|prisma.sampleRequest.findUnique@1059, prisma.sampleRequest.update@1066|`components/merchandising/SampleDetailModal.tsx:268`|
|`actions/sample.ts:1093 cancelSampleRequest`|getOrgContext@1094|prisma.sampleRequest.findUnique@1100, prisma.sampleRequest.update@1105|—|
|`actions/sample.ts:1135 getSampleDetail`|getOrgContext@1136|prisma.sampleRequest.findUnique@1139|`components/merchandising/SampleDetailModal.tsx:118`|
|`actions/sample.ts:1196 compareSampleRevisions`|getOrgContext@1197|prisma.sampleRequest.findUnique@1200|`components/merchandising/SampleRevisionCompareModal.tsx:40`|
|`actions/sample.ts:1290 getSampleAnalytics`|getOrgContext@1291|prisma.sampleRequest.findMany@1294|`components/merchandising/SampleLifecycleHub.tsx:65`|
|`actions/sample.ts:1380 updateSampleStatus`|getOrgContext@1408|prisma.sampleRequest.findUnique@1410, prisma.sampleRevision.update@1418, prisma.sampleRequest.update@1423|—|
|`actions/sample.ts:1434 linkSampleToOrder`|getOrgContext@1435|prisma.sampleRequest.findUnique@1437, prisma.sampleRequest.update@1440|—|
|`actions/settings.ts:10 updateOrganization`|getOrgContextWithRole@11, getSubscriptionAccess@13|prisma.organization.update@23|`app/dashboard/settings/SettingsClient.tsx:102`|
|`actions/settings.ts:40 updateOrgBankDetails`|getOrgContextWithRole@48|prisma.organization.update@55|`app/dashboard/settings/SettingsClient.tsx:512`|
|`actions/settings.ts:75 removeMember`|getOrgContextWithRole@76, getSubscriptionAccess@78|prisma.orgMembership.findUnique@87, prisma.orgMembership.update@100|`app/dashboard/settings/SettingsClient.tsx:117`|
|`actions/settings.ts:113 inviteMember`|getOrgContextWithRole@114, getSubscriptionAccess@126|prisma.orgMembership.findFirst@131, prisma.teamInvite.findFirst@142, prisma.teamInvite.create@161, prisma.notificationLog.create@201|`app/dashboard/settings/SettingsClient.tsx:166`|
|`actions/settings.ts:221 cancelInviteAction`|getOrgContextWithRole@222|prisma.teamInvite.findUnique@228, prisma.teamInvite.update@236|`app/dashboard/settings/SettingsClient.tsx:131`|
|`actions/settings.ts:245 resendInvitation`|getOrgContextWithRole@246|prisma.teamInvite.findUnique@252, prisma.teamInvite.update@267|`app/dashboard/settings/SettingsClient.tsx:144`|
|`actions/stages.ts:15 getStageTemplates`|getOrgContext@16|prisma.stageTemplate.findMany@18|`app/dashboard/settings/stages/page.tsx:12`|
|`actions/stages.ts:26 createStageTemplate`|getOrgContextWithRole@27|prisma.stageTemplate.count@32, prisma.stageTemplate.create@37|`app/dashboard/settings/stages/StageLibraryClient.tsx:198`|
|`actions/stages.ts:55 updateStageTemplate`|getOrgContextWithRole@59|prisma.stageTemplate.findUnique@64, prisma.stageTemplate.update@70|`app/dashboard/settings/stages/StageLibraryClient.tsx:218`|
|`actions/stages.ts:86 reorderStageTemplates`|getOrgContextWithRole@87|prisma.$transaction@93, prisma.stageTemplate.update@95|`app/dashboard/settings/stages/StageLibraryClient.tsx:186`|
|`actions/stages.ts:109 deleteStageTemplate`|getOrgContextWithRole@110|prisma.stageTemplate.findUnique@115, prisma.orderStage.count@124, prisma.stageTemplate.delete@133|`app/dashboard/settings/stages/StageLibraryClient.tsx:234`|
|`actions/stages.ts:141 getRecentStageTemplatesOrDefaults`|getOrgContext@142|prisma.stageTemplate.findMany@144, prisma.order.findMany@149|`app/dashboard/orders/new/page.tsx:196`|
|`actions/t-and-a.ts:31 createTaTemplate`|getOrgContext@43|prisma.taTemplate.create@53|—|
|`actions/t-and-a.ts:90 initializeOrderTaSchedule`|getOrgContext@102|prisma.order.findUnique@120, prisma.orderTaSchedule.findUnique@127, prisma.$transaction@131, tx.milestoneExecution.deleteMany@133, tx.orderTaSchedule.delete@134, tx.orderTaSchedule.create@137, tx.milestoneExecution.createMany@164|`components/MerchandisingClient.tsx:269`|
|`actions/t-and-a.ts:190 logMilestoneProgress`|getOrgContext@208|prisma.milestoneExecution.findUnique@214, prisma.milestoneExecution.update@247, prisma.milestoneExecution.findMany@306, prisma.orderTaSchedule.update@319|`components/MerchandisingClient.tsx:299`|
|`actions/t-and-a.ts:354 applyCascadeShift`|getOrgContext@361|prisma.orderTaSchedule.findUnique@371, prisma.$transaction@385, tx.milestoneExecution.update@404, tx.milestoneExecution.findMany@415, tx.orderTaSchedule.update@428|`components/MerchandisingClient.tsx:355`|
|`actions/t-and-a.ts:455 updateMilestoneOffset`|getOrgContext@459|prisma.milestoneExecution.findUnique@465, prisma.milestoneExecution.update@483|`components/MerchandisingClient.tsx:379`|
|`actions/ta.ts:25 generateOrderTaSchedule`|getOrgContext@31|prisma.orderTaSchedule.findUnique@42, prisma.taTemplate.findUnique@48, prisma.$transaction@66, tx.milestoneExecution.deleteMany@68, tx.orderTaSchedule.delete@69, tx.orderTaSchedule.create@72, tx.milestoneExecution.createMany@100|`app/actions/quotation.ts:570`|
|`actions/ta.ts:171 updateMilestoneProgress`|getOrgContext@178|prisma.milestoneExecution.findUnique@184, prisma.$transaction@210, tx.milestoneExecution.update@212, tx.milestoneExecution.findMany@235, tx.orderTaSchedule.update@248|—|
|`actions/ta.ts:276 getTaScheduleForOrder`|getOrgContext@277|prisma.orderTaSchedule.findUnique@280|—|
|`actions/ta.ts:303 executeMilestoneCascade`|getOrgContext@308|prisma.orderTaSchedule.findUnique@318, prisma.$transaction@334, tx.milestoneExecution.findMany@358, tx.orderTaSchedule.update@371|—|
|`actions/user.ts:24 registerUser`|—|prisma.user.findUnique@39, prisma.user.create@50|`app/sign-up/page.tsx:45`|
|`actions/user.ts:66 updateUserProfile`|auth@73|prisma.user.update@80|`app/dashboard/settings/SettingsClient.tsx:66`|
|`actions/user.ts:98 changePassword`|auth@104|prisma.user.findUnique@111, prisma.user.update@140|`app/actions/user.ts:149`, `app/dashboard/settings/SettingsClient.tsx:82`|
|`actions/user.ts:148 changeUserPassword`|—|—|—|
|`actions/user.ts:152 sendPasswordReset`|—|prisma.user.findUnique@155, prisma.passwordResetToken.create@168|`app/forgot-password/page.tsx:21`|
|`actions/user.ts:256 resetPassword`|—|prisma.passwordResetToken.findUnique@267, prisma.$transaction@277, prisma.user.update@278, prisma.passwordResetToken.update@282|`app/reset-password/page.tsx:36`|
|`onboarding/actions.ts:22 getExistingOrganization`|auth@28|prisma.buyerProfile.findUnique@32, prisma.orgMembership.findMany@39, prisma.teamInvite.findFirst@58|`app/onboarding/page.tsx:27`|
|`onboarding/actions.ts:73 createOrganizationAction`|auth@74|prisma.orgMembership.findFirst@80, prisma.$transaction@101, tx.organization.create@102, tx.orgMembership.create@110, tx.subscription.create@118, tx.stageTemplate.createMany@127|`app/onboarding/page.tsx:54`|
|`onboarding/actions.ts:147 createBuyerProfileAction`|auth@153|prisma.buyerProfile.upsert@167|`app/onboarding/page.tsx:69`|

## Appendix C · Complete Prisma field and relation index

Source is prisma/schema.prisma. Each model lists scalar and enum fields, navigation fields, foreign keys and unique or index declarations. ? means optional and [] means many. Field defaults are omitted.

### Organization · L9

- Fields · `id String PK · name String · location String? · productType String? · createdAt DateTime · updatedAt DateTime · invoicePrefix String? · invoiceSequence Int · bankBeneficiaryName String? · bankName String? · bankAccountNo String? · bankSwift String? · bankIban String?`
- Relations · `memberships OrgMembership[] · orders Order[] · fabricItems FabricInventoryItem[] · yarnInventory YarnInventoryItem[] · subscription Subscription? · notifications NotificationLog[] · lineItems OrderLineItem[] · stageProgress StageProgressLog[] · documents OrderDocument[] · stageTemplates StageTemplate[] · orderStages OrderStage[] · teamInvites TeamInvite[] · buyerAccess OrderBuyerAccess[] · invoices InvoiceRecord[] · costingSheets CostingSheet[] · auditLogs AuditLog[] · taTemplates TaTemplate[] · orderTaSchedules OrderTaSchedule[] · sampleRequests SampleRequest[] · inquiries Inquiry[] · inquiryRecipients InquiryRecipient[] · quotations Quotation[] · styleBoms StyleBOM[] · materialRequisitions MaterialRequisition[] · packingLists PackingList[] · exportPackages ExportDocumentPackage[] · externalFactories ExternalFactory[] · externalOrders ExternalOrder[] · visibilityRules OrderVisibilityRule[]`

### User · L57

- Fields · `id String PK · email String unique · password String? · firstName String? · lastName String? · imageUrl String? · emailVerified DateTime? · twoFactorEnabled Boolean · createdAt DateTime · updatedAt DateTime · deletedAt DateTime?`
- Relations · `accounts Account[] · sessions Session[] · memberships OrgMembership[] · progressLogs StageProgressLog[] · orders Order[] · passwordResets PasswordResetToken[] · emailVerifications EmailVerificationToken[] · buyerProfile BuyerProfile? · invitedTeams TeamInvite[] · grantedBuyerAccess OrderBuyerAccess[] · createdInquiries Inquiry[] @relation("BuyerInquiries") · assignedInquiries Inquiry[] @relation("AssignedInquiries") · assignedInquiryRecipients InquiryRecipient[] · merchandisedOrders Order[] @relation("MerchandiserOrders")`

### Account · L86

- Fields · `id String PK · userId String · type String · provider String · providerAccountId String · refresh_token String? · access_token String? · expires_at Int? · token_type String? · scope String? · id_token String? · session_state String?`
- Relations · `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@unique([provider, providerAccountId]) · @@index([userId])`

### Session · L106

- Fields · `id String PK · sessionToken String unique · userId String · expires DateTime`
- Relations · `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([userId])`

### VerificationToken · L116

- Fields · `identifier String · token String unique · expires DateTime`
- Keys and indexes · `@@unique([identifier, token])`

### PasswordResetToken · L124

- Fields · `id String PK · userId String · tokenHash String unique · expiresAt DateTime · usedAt DateTime? · createdAt DateTime`
- Relations · `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([userId])`

### EmailVerificationToken · L137

- Fields · `id String PK · userId String · tokenHash String unique · expiresAt DateTime · createdAt DateTime`
- Relations · `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([userId])`

### OrgRole · L149

`OWNER PRODUCTION_DEPARTMENT MARKETING_DEPARTMENT BUYER`

### BuyerProfile · L156

- Fields · `id String PK · userId String unique · email String · firstName String? · lastName String? · companyName String? · country String? · location String? · phone String? · businessType String? · createdAt DateTime · updatedAt DateTime`
- Relations · `user User @relation(fields: [userId], references: [id], onDelete: Cascade) · orderAccess OrderBuyerAccess[] · inquiries Inquiry[]`

### OrderBuyerAccess · L175

- Fields · `id String PK · orderId String · organizationId String · buyerUserId String · buyerEmail String · grantedByUserId String · grantedAt DateTime · status String · acceptedAt DateTime? · declinedAt DateTime?`
- Relations · `order Order @relation(fields: [orderId], references: [id]) · organization Organization @relation(fields: [organizationId], references: [id]) · buyer BuyerProfile @relation(fields: [buyerUserId], references: [userId], onDelete: Cascade) · grantedBy User @relation(fields: [grantedByUserId], references: [id])`
- Keys and indexes · `@@unique([orderId, buyerUserId]) · @@index([buyerUserId]) · @@index([buyerEmail]) · @@index([organizationId]) · @@index([orderId]) · @@index([status])`

### OrgMembership · L200

- Fields · `id String PK · userId String · organizationId String · role OrgRole · createdAt DateTime · updatedAt DateTime · deletedAt DateTime?`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@unique([userId, organizationId]) · @@index([organizationId]) · @@index([userId])`

### StageTemplate · L217

- Fields · `id String PK · organizationId String · name String · description String? · color String · defaultSequence Int · isSystemDefault Boolean · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId]) · @@index([organizationId, defaultSequence])`

### OrderStage · L234

- Fields · `id String PK · orderId String · organizationId String · name String · description String? · color String · sequence Int · isFinal Boolean · isCustom Boolean · stageTemplateId String? · createdAt DateTime · updatedAt DateTime`
- Relations · `order Order @relation(fields: [orderId], references: [id]) · organization Organization @relation(fields: [organizationId], references: [id]) · progressLogs StageProgressLog[]`
- Keys and indexes · `@@unique([orderId, sequence]) · @@index([orderId]) · @@index([organizationId])`

### Order · L257

- Fields · `id String PK · organizationId String · createdByUserId String? · buyerName String · buyerRepresentative String? · poNumber String? · proformaInvoiceNo String? · paymentTerms String? · incoterms String? · portOfLoading String? · deadline DateTime · createdAt DateTime · updatedAt DateTime · deletedAt DateTime? · buyerViewCount Int · lastBuyerViewAt DateTime? · brand String? · department String? · season String? · productCategory String? · orderStatus String · holdReason String? · priority String · merchandiserUserId String? · productionReadinessPct Float? · totalCbm Float? · cartonsCount Int? · shipmentReadinessPct Float?`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · createdBy User? @relation(fields: [createdByUserId], references: [id]) · merchandiser User? @relation("MerchandiserOrders", fields: [merchandiserUserId], references: [id], onDelete: SetNull) · lineItems OrderLineItem[] · stages OrderStage[] · documents OrderDocument[] · buyerAccess OrderBuyerAccess[] · taSchedule OrderTaSchedule? · sampleRequests SampleRequest[] · styleBoms StyleBOM[] · materialRequisitions MaterialRequisition[] · packingLists PackingList[] · exportPackages ExportDocumentPackage[]`
- Keys and indexes · `@@index([organizationId]) · @@index([merchandiserUserId]) · @@index([orderStatus]) · @@index([priority])`

### OrderLineItem · L309

- Fields · `id String PK · orderId String · organizationId String · itemCode String · styleName String · fabricType String? · fabricGsm Int? · color String? · printDetails String? · unitPrice Float? · sizeBreakdown Json · totalQty Int · defectRate Float? · createdAt DateTime · updatedAt DateTime · deletedAt DateTime?`
- Relations · `order Order @relation(fields: [orderId], references: [id]) · organization Organization @relation(fields: [organizationId], references: [id]) · stageProgress StageProgressLog[]`
- Keys and indexes · `@@index([orderId]) · @@index([organizationId])`

### StageProgressLog · L335

- Fields · `id String PK · orderLineItemId String · organizationId String · orderStageId String · quantity Int · loggedByUserId String · loggedAt DateTime · operatorUnit String? · defectRate Float? · stageStatus String · createdAt DateTime · updatedAt DateTime`
- Relations · `orderLineItem OrderLineItem @relation(fields: [orderLineItemId], references: [id]) · organization Organization @relation(fields: [organizationId], references: [id]) · orderStage OrderStage @relation(fields: [orderStageId], references: [id]) · loggedBy User? @relation(fields: [loggedByUserId], references: [id])`
- Keys and indexes · `@@index([orderLineItemId]) · @@index([organizationId]) · @@index([orderStageId])`

### OrderDocument · L359

- Fields · `id String PK · orderId String · organizationId String · r2Key String · fileName String · uploadedAt DateTime · createdAt DateTime · updatedAt DateTime`
- Relations · `order Order @relation(fields: [orderId], references: [id]) · organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([orderId]) · @@index([organizationId])`

### FabricInventoryItem · L376

- Fields · `id String PK · organizationId String · fabricType String · gsm Int? · color String? · quantityMeters Float · createdAt DateTime · updatedAt DateTime · deletedAt DateTime?`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId])`

### YarnInventoryItem · L392

- Fields · `id String PK · organizationId String · yarnCount String · composition String · color String? · lotNumber String? · supplier String? · pricePerBag Float? · quantityKg Float · reorderLevelKg Float · notes String? · updatedAt DateTime · createdAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId])`

### PlanTier · L413

`PRO`

### SubscriptionStatus · L417

`TRIALING ACTIVE PAST_DUE CANCELED`

### Subscription · L424

- Fields · `id String PK · organizationId String unique · lemonSqueezyCustomerId String? · lemonSqueezySubscriptionId String? unique · lemonSqueezyOrderId String? · lemonSqueezyVariantId String? · plan PlanTier · status SubscriptionStatus · trialEndsAt DateTime? · currentPeriodEnd DateTime? · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`

### NotificationLog · L440

- Fields · `id String PK · organizationId String · orderId String? · buyerInviteId String? · channel String · recipient String · eventType String · subject String? · success Boolean · errorMessage String? · sentAt DateTime · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId]) · @@index([orderId])`

### InviteStatus · L461

`PENDING ACCEPTED DECLINED EXPIRED`

### TeamInvite · L468

- Fields · `id String PK · organizationId String · orderId String? · invitedEmail String · invitedByUserId String · role OrgRole · status InviteStatus · tokenHash String? unique · expiresAt DateTime · acceptedAt DateTime? · declinedAt DateTime? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · invitedBy User? @relation(fields: [invitedByUserId], references: [id])`
- Keys and indexes · `@@index([organizationId]) · @@index([invitedEmail]) · @@index([invitedEmail, status])`

### InvoiceRecord · L491

- Fields · `id String PK · organizationId String · invoiceNumber String · buyerName String · buyerEmail String? · poNumber String? · orderId String? · currency String · deliveryTerms String? · portOfLoading String? · lineItems Json · subtotal Float · discount Float · tax Float · total Float · notes String? · paymentTerms String? · status String · dueDate DateTime? · sentAt DateTime? · paidAt DateTime? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId])`

### CostingSheet · L521

- Fields · `id String PK · organizationId String · sheetNumber String · customerName String · styleCode String? · styleDescription String · fabricType String · gsm Int? · color String? · quantity Int · quantityBuffer Float · sizeRange String? · moq String? · category String? · embellishment String? · washType String? · yarnComponents Json · bagWeightKg Float · perKgKnittingRate Float · knittingWastage Float · perKgDyeingRate Float · dyeingWastage Float · perKgAOP Float · aopWastage Float · mainBodyComponents Json · mainBodyWastage Float · hasRib Boolean · ribFabricName String? · ribGsm Int? · ribYarnComponents Json · ribKnittingRate Float · ribKnittingWastage Float · ribDyeingRate Float · ribDyeingWastage Float · ribAOP Float · ribComponents Json · ribWastage Float · jerseyTrimGrams Float · cmtCost Float · printCost Float · embellishmentCost Float · testingCost Float · samplingCost Float · washCostPerKg Float · washType2 String? · localLogistics Float · miscCost Float · excessCuttingPct Float · overheadsPct Float · bankChargesPct Float · baseCurrency String · targetCurrency String · conversionRate Float · targetMarginPct Float · dutiesPct Float · seaFreightPerPcs Float · domesticTruckingPerPcs Float · ddpTarget Float? · accessories Json · fabricPerKgRate Float? · costingMethod String · fabricUnit String? · fabricRatePerMeter Float? · fabricWidthInches Float? · consumptionEntryMode String? · garmentConsumptionMeters Float? · directConsumptionValue Float? · totalOrderFabricMeters Float? · hasTrimFabric Boolean · trimFabricRatePerMeter Float? · trimFabricWidthInches Float? · trimGarmentConsumptionMeters Float? · perPcsFabricCost Float? · totalCost Float? · netPriceUSD Float? · salePriceUSD Float? · profitPerPcsUSD Float? · profitPct Float? · fobPriceUSD Float? · ldpPriceUSD Float? · ddpPriceUSD Float? · status String · notes String? · linkedOrderId String? · invoiceId String? · createdAt DateTime · updatedAt DateTime · inquiryId String?`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · quotations Quotation[] · inquiry Inquiry? @relation(fields: [inquiryId], references: [id], onDelete: SetNull)`
- Keys and indexes · `@@index([organizationId]) · @@index([inquiryId])`

### AuditLog · L623

- Fields · `id String PK · organizationId String · userId String? · userEmail String? · module String · entityType String · entityId String · action String · previousState Json? · newState Json? · metadata Json? · createdAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@index([organizationId]) · @@index([entityId]) · @@index([module])`

### TaMilestoneType · L648

`YARN_BOOKING FABRIC_KNITTING_WEAVING FABRIC_BOOKING FABRIC_IN_HOUSE LAB_DIP_SUBMISSION PROTO_SAMPLE TRIM_SOURCING TRIMS_IN_HOUSE FIT_SAMPLE SIZE_SET PP_MEETING PP_APPROVAL PLANNED_CUTTING_DATE BULK_SEWING SEWING_START WASH_APPROVAL FINISHING_START PACKING_START TOP_SAMPLE FINAL_INSPECTION SHIPMENT_BOOKING EX_FACTORY_DATE CUSTOM`

### TaStatus · L674

`ON_TRACK AT_RISK DELAYED COMPLETED`

### TaTemplate · L681

- Fields · `id String PK · organizationId String · name String · description String? · productCategory String · isDefault Boolean · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · milestones TaTemplateMilestone[]`
- Keys and indexes · `@@index([organizationId])`

### TaTemplateMilestone · L697

- Fields · `id String PK · templateId String · milestoneType TaMilestoneType · name String · daysOffsetFromTarget Int · prerequisiteType TaMilestoneType? · leadTimeDays Int · isMandatory Boolean · responsibleRole String? · isCriticalPath Boolean`
- Relations · `template TaTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([templateId])`

### OrderTaSchedule · L714

- Fields · `id String PK · organizationId String · orderId String unique · templateId String? · targetExFactoryDate DateTime · targetPcd DateTime? · overallStatus TaStatus · workingDaysConfig Json? · lastRecalculatedAt DateTime · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · order Order @relation(fields: [orderId], references: [id], onDelete: Cascade) · executions MilestoneExecution[]`
- Keys and indexes · `@@index([organizationId]) · @@index([orderId])`

### MilestoneExecution · L735

- Fields · `id String PK · scheduleId String · organizationId String · milestoneType TaMilestoneType · name String · plannedDate DateTime · revisedDate DateTime? · actualDate DateTime? · daysOffset Int · prerequisiteType TaMilestoneType? · varianceDays Int · status TaStatus · notes String? · completedByUserId String? · responsibleUserId String? · responsibleDepartment String? · blockerReason String? · isBlocked Boolean · isCriticalPath Boolean · dependencyExecutionId String? · historyLogs Json? · workingDaysOffset Int? · updatedAt DateTime`
- Relations · `schedule OrderTaSchedule @relation(fields: [scheduleId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([scheduleId]) · @@index([organizationId])`

### SampleType · L770

`DEVELOPMENT_SAMPLE PROTO FIT SIZE_SET PP_SAMPLE TOP SHIPPING_SAMPLE SALESMAN PHOTO WASH_SAMPLE LAB_DIP STRIKE_OFF TRIM_APPROVAL CUSTOM`

### SampleStatus · L787

`DRAFT REQUESTED IN_DEVELOPMENT INTERNAL_REVIEW REVISION_INTERNAL READY_FOR_DISPATCH DISPATCHED IN_TRANSIT DELIVERED UNDER_BUYER_REVIEW BUYER_REVIEW APPROVED APPROVED_WITH_COMMENTS REJECTED REJECTED_RESUBMIT REVISION_REQUIRED CANCELLED SUPERSEDED PRODUCTION_RELEASED ON_HOLD`

### SampleRequest · L810

- Fields · `id String PK · organizationId String · orderId String? · inquiryId String? · sampleNumber String? · styleCode String · styleName String · sampleType SampleType · customType String? · currentRevision Int · status SampleStatus · priority String · isHold Boolean · holdReason String? · isProductionGate Boolean · isProductionReleased Boolean · productionReleasedAt DateTime? · productionReleasedByUserId String? · sampleCostUSD Float? · targetDate DateTime? · dispatchDeadline DateTime? · approvalDeadline DateTime? · assignedUserId String? · responsibleDepartment String? · buyerName String? · buyerEmail String? · season String? · colorway String? · size String? · notes String? · buyerFeedback String? · merchandiserNotes String? · measurementSpecs Json? · measurementVersion String? · sampleImages Json? · internalReviewChecklist Json? · buyerChangeRequests Json? · requestsTasks Json? · commentsThread Json? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · order Order? @relation(fields: [orderId], references: [id], onDelete: SetNull) · inquiry Inquiry? @relation(fields: [inquiryId], references: [id], onDelete: SetNull) · revisions SampleRevision[]`
- Keys and indexes · `@@index([organizationId]) · @@index([orderId]) · @@index([inquiryId])`

### SampleRevision · L863

- Fields · `id String PK · sampleRequestId String · organizationId String · revisionNumber Int · status SampleStatus · techPackUrl String? · specDetails Json? · revisionReasonCategory String? · revisionReasonText String? · requestedChangesSummary String? · developmentNotes String? · internalReviewChecklist Json? · measurementSpecs Json? · sampleImages Json? · sampleAttachments Json? · internalCost Float? · courierCarrier String? · courierAwb String? · trackingStatus String? · dispatchedAt DateTime? · expectedDeliveryAt DateTime? · deliveredAt DateTime? · deliveryRecipient String? · proofOfDeliveryUrl String? · feedbackComments String? · rejectionReasons Json? · rejectionTags String[] · rejectionAttachments String[] · reviewedAt DateTime? · reviewedByEmail String? · createdAt DateTime · updatedAt DateTime`
- Relations · `sampleRequest SampleRequest @relation(fields: [sampleRequestId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([sampleRequestId]) · @@index([organizationId])`

### InquiryStatus · L907

`DRAFT SUBMITTED UNDER_REVIEW ASSIGNED IN_PROGRESS AWAITING_APPROVAL CHANGES_REQUESTED APPROVED SENT_TO_BUYER BUYER_CHANGE_REQUESTED ACCEPTED REJECTED CLOSED CANCELLED OPEN QUOTED DECLINED EXPIRED`

### QuotationStatus · L928

`DRAFT SENT_TO_BUYER NEGOTIATING ACCEPTED REVISED REJECTED EXPIRED CONVERTED_TO_ORDER`

### Incoterm · L939

`FOB CIF EXW CFR DDP LDP`

### Inquiry · L948

- Fields · `id String PK · organizationId String · inquiryNumber String unique · buyerName String · buyerEmail String · styleCode String? · styleDescription String? · garmentCategory String? · targetDeliveryDate DateTime? · notes String? · status InquiryStatus · createdAt DateTime · updatedAt DateTime · title String? · referenceNumber String? · inquiryType String? · productCategory String? · targetTotalQty Int? · requiredExFactoryDate DateTime? · destinationCountry String? · destinationPort String? · currency String · priority String · incoterm Incoterm? · paymentTerms String? · technicalSpecs Json? · commercialRequirements Json? · buyerUserId String? · buyerProfileId String? · assignedUserId String? · assignedAt DateTime? · assignedByUserId String? · submittedAt DateTime? · ownerApprovedAt DateTime? · ownerApprovedByUserId String? · buyerRespondedAt DateTime? · convertedOrderId String?`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · buyerUser User? @relation("BuyerInquiries", fields: [buyerUserId], references: [id], onDelete: SetNull) · assignedUser User? @relation("AssignedInquiries", fields: [assignedUserId], references: [id], onDelete: SetNull) · buyerProfile BuyerProfile? @relation(fields: [buyerProfileId], references: [id], onDelete: SetNull) · recipients InquiryRecipient[] · quotations Quotation[] · sampleRequests SampleRequest[] · styles InquiryStyle[] · attachments InquiryAttachment[] · comments InquiryComment[] · approvalSnapshots InquiryApprovalSnapshot[] · activityEvents InquiryActivityEvent[] · costingSheets CostingSheet[]`
- Keys and indexes · `@@index([organizationId]) · @@index([buyerUserId]) · @@index([assignedUserId]) · @@index([status])`

### InquiryRecipient · L1010

- Fields · `id String PK · inquiryId String · supplierOrgId String · assignedUserId String? · assignedAt DateTime? · assignedByUserId String? · status String · declineReason String? · declineNotes String? · viewedAt DateTime? · submittedAt DateTime? · ownerApprovedAt DateTime? · ownerApprovedByUserId String? · internalNotes String? · createdAt DateTime · updatedAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade) · supplierOrg Organization @relation(fields: [supplierOrgId], references: [id]) · assignedUser User? @relation(fields: [assignedUserId], references: [id], onDelete: SetNull) · responses InquirySupplierResponse[] · comments InquiryComment[]`
- Keys and indexes · `@@unique([inquiryId, supplierOrgId]) · @@index([inquiryId]) · @@index([supplierOrgId]) · @@index([assignedUserId]) · @@index([status])`

### InquirySupplierResponse · L1041

- Fields · `id String PK · recipientId String · inquiryId String · supplierOrgId String · version Int · status String · quotedPrice Float? · currency String · moq Int? · leadTimeDays Int? · sampleLeadTimeDays Int? · paymentTerms String? · deliveryTerms String? · validityDays Int? · validUntil DateTime? · supplierNotes String? · changeRequestNotes String? · styleQuotes Json? · internalCosting Json? · attachments Json? · submittedAt DateTime? · approvedAt DateTime? · approvedByUserId String? · createdAt DateTime · updatedAt DateTime`
- Relations · `recipient InquiryRecipient @relation(fields: [recipientId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([recipientId]) · @@index([inquiryId]) · @@index([supplierOrgId]) · @@index([status])`

### InquiryStyle · L1076

- Fields · `id String PK · inquiryId String · buyerStyleCode String · productName String · productCategory String? · garmentDescription String? · fabricComposition String? · fabricType String? · gsm Int? · color String? · colorReferences String? · sizeRange String? · quantity Int · targetPrice Float? · requestedMoq Int? · sizeBreakdown Json? · colorBreakdown Json? · packagingRequirements String? · labelRequirements String? · specialInstructions String? · technicalSpecs Json? · createdAt DateTime · updatedAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([inquiryId])`

### InquiryAttachment · L1106

- Fields · `id String PK · inquiryId String · fileName String · fileType String · fileSize Int · r2Key String · uploadedByUserId String · visibility String · createdAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([inquiryId])`

### InquiryComment · L1122

- Fields · `id String PK · inquiryId String · recipientId String? · authorUserId String · authorName String · authorRole String · message String · isInternal Boolean · createdAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade) · recipient InquiryRecipient? @relation(fields: [recipientId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([inquiryId]) · @@index([recipientId])`

### InquiryApprovalSnapshot · L1140

- Fields · `id String PK · inquiryId String · quotationId String · quotationNumber String · quotationVersion Int · approvedPrice Float · currency String · approvedQuantities Json? · approvedDeliveryTerms String? · approvedDocuments Json? · ownerNotes String? · approvedByUserId String · approvedByName String · approvedAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([inquiryId])`

### InquiryActivityEvent · L1161

- Fields · `id String PK · inquiryId String · recipientId String? · action String · actorUserId String? · actorName String? · actorRole String? · details Json? · createdAt DateTime`
- Relations · `inquiry Inquiry @relation(fields: [inquiryId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([inquiryId]) · @@index([recipientId]) · @@index([createdAt])`

### Quotation · L1179

- Fields · `id String PK · organizationId String · inquiryId String? · quotationNumber String unique · costingSheetId String? · incoterm Incoterm · currency String · validUntil DateTime · status QuotationStatus · convertedOrderId String? · activeRevisionNumber Int · buyerName String? · buyerEmail String? · season String? · styleCode String? · styleDescription String? · targetExFactoryDate DateTime? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · inquiry Inquiry? @relation(fields: [inquiryId], references: [id], onDelete: SetNull) · costingSheet CostingSheet? @relation(fields: [costingSheetId], references: [id], onDelete: SetNull) · revisions QuotationRevision[]`
- Keys and indexes · `@@index([organizationId]) · @@index([inquiryId])`

### QuotationRevision · L1209

- Fields · `id String PK · quotationId String · organizationId String · revisionNumber Int · incoterm Incoterm · currency String · baseCostingSummary Json? · marginAdjustments Json? · notes String? · createdAt DateTime`
- Relations · `quotation Quotation @relation(fields: [quotationId], references: [id], onDelete: Cascade) · slabs QuotationSlab[]`
- Keys and indexes · `@@index([quotationId])`

### QuotationSlab · L1227

- Fields · `id String PK · quotationRevisionId String · minQuantity Int · maxQuantity Int? · unitPriceUSD Float · marginPct Float · fobPrice Float? · cifPrice Float? · ddpPrice Float? · ldpPrice Float?`
- Relations · `revision QuotationRevision @relation(fields: [quotationRevisionId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([quotationRevisionId])`

### MaterialCategory · L1248

`FABRIC YARN TRIMS_ACCESSORIES PACKAGING LABEL_HANGTAG`

### RequisitionCategory · L1256

`YARN_INDENT FABRIC_DYEING_INDENT ACCESSORIES_TRIMS_INDENT PACKAGING_INDENT`

### RequisitionStatus · L1263

`DRAFT SUBMITTED_TO_PURCHASE PO_ISSUED PARTIALLY_RECEIVED FULFILLED`

### StyleBOM · L1271

- Fields · `id String PK · organizationId String · orderId String? · styleCode String · styleName String · totalOrderPcs Int · totalCalculatedFabricKg Float? · status String · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · order Order? @relation(fields: [orderId], references: [id], onDelete: SetNull) · items BOMItem[] · requisitions MaterialRequisition[]`
- Keys and indexes · `@@index([organizationId]) · @@index([orderId])`

### BOMItem · L1292

- Fields · `id String PK · bomId String · organizationId String · category MaterialCategory · itemName String · specification String? · unitOfMeasure String · consumptionPerPc Float · wastageAllowancePct Float · calculatedRequirementQty Float · supplierName String? · availableStockQty Float? · reservedStockQty Float? · shortageQty Float? · readinessStatus String · unitPrice Float? · totalCost Float?`
- Relations · `bom StyleBOM @relation(fields: [bomId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([bomId])`

### MaterialRequisition · L1316

- Fields · `id String PK · organizationId String · bomId String? · orderId String? · requisitionNumber String unique · category RequisitionCategory · status RequisitionStatus · requestedByUserId String? · targetDeliveryDate DateTime? · notes String? · productionReadinessImpact Float? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · bom StyleBOM? @relation(fields: [bomId], references: [id], onDelete: SetNull) · order Order? @relation(fields: [orderId], references: [id], onDelete: SetNull) · items RequisitionItem[]`
- Keys and indexes · `@@index([organizationId]) · @@index([bomId])`

### RequisitionItem · L1340

- Fields · `id String PK · requisitionId String · itemName String · specification String? · uom String · requiredQty Float · orderedQty Float · receivedQty Float · unitPrice Float? · notes String?`
- Relations · `requisition MaterialRequisition @relation(fields: [requisitionId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([requisitionId])`

### PackingType · L1361

`SOLID_SIZE_SOLID_COLOR RATIO_ASSORTED`

### PackageStatus · L1366

`DRAFT VALIDATED DOCUMENTS_GENERATED DISPATCHED`

### PackingList · L1373

- Fields · `id String PK · organizationId String · orderId String? · manualPoNumber String? · manualBuyerName String? · packingListNumber String unique · invoiceNumber String? · packingType PackingType · containerNumber String? · sealNumber String? · vesselFlightNo String? · billOfLadingNo String? · portOfLoading String? · portOfDischarge String? · shipper String? · consignee String? · destination String? · marksAndNumbers String? · packingDate DateTime · status String · finalisedAt DateTime? · totalCartons Int · totalPcsPacked Int · totalGrossWeightKg Float · totalNetWeightKg Float · totalCbm Float · orderedVsPackedVariance Int · isValidated Boolean · validatedAt DateTime? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · order Order? @relation(fields: [orderId], references: [id], onDelete: Cascade) · cartons CartonItem[] · exportPackages ExportDocumentPackage[]`
- Keys and indexes · `@@index([organizationId]) · @@index([orderId])`

### CartonItem · L1415

- Fields · `id String PK · packingListId String · cartonRange String? · cartonNumberStart Int? · cartonNumberEnd Int? · totalCartonCount Int · styleCode String · description String? · color String? · size String? · sizeRatio String? · sizeRatioBreakdown Json? · pcsPerCarton Int · totalPcsInSlab Int · grossWeightPerCartonKg Float · netWeightPerCartonKg Float · lengthCm Float · widthCm Float · heightCm Float · calculatedCbm Float · cbmPerCarton Float? · packedPcs Int? · ratioDetails Json?`
- Relations · `packingList PackingList @relation(fields: [packingListId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([packingListId])`

### ExportDocumentPackage · L1445

- Fields · `id String PK · organizationId String · packingListId String · orderId String · packageNumber String unique · commercialInvoiceNo String · billOfLadingNo String? · certificateOfOriginNo String? · customsDocNo String? · status PackageStatus · generatedAt DateTime · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · packingList PackingList @relation(fields: [packingListId], references: [id], onDelete: Cascade) · order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([organizationId]) · @@index([packingListId])`

### ExternalFactory · L1469

- Fields · `id String PK · organizationId String · factoryName String · contactPerson String? · contactEmail String? · contactPhone String? · location String? · notes String? · createdAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · placedOrders ExternalOrder[]`
- Keys and indexes · `@@index([organizationId])`

### ExternalOrder · L1487

- Fields · `id String PK · organizationId String · externalFactoryId String · poNumber String? · styleDescription String · totalQty Int · unitPrice Float? · currency String · deadline DateTime? · paymentTerms String? · incoterm String? · portalUrl String? · status String · notes String? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id]) · externalFactory ExternalFactory @relation(fields: [externalFactoryId], references: [id]) · trackingEntries ExternalOrderTracking[]`
- Keys and indexes · `@@index([organizationId])`

### ExternalOrderTracking · L1515

- Fields · `id String PK · externalOrderId String · stageName String · unitsCompleted Int? · loggedAt DateTime · source String · notes String?`
- Relations · `externalOrder ExternalOrder @relation(fields: [externalOrderId], references: [id], onDelete: Cascade)`
- Keys and indexes · `@@index([externalOrderId])`

### OrderVisibilityRule · L1530

- Fields · `id String PK · organizationId String · orderId String · role OrgRole · showBuyerName Boolean · showUnitPrice Boolean · showTotalValue Boolean · showCosting Boolean · showDeadline Boolean · visibleStageIds Json? · createdAt DateTime · updatedAt DateTime`
- Relations · `organization Organization @relation(fields: [organizationId], references: [id])`
- Keys and indexes · `@@unique([orderId, role]) · @@index([organizationId]) · @@index([orderId])`

