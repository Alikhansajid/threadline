# Threadline phases 8–10

**Release decision — hold.** These phases cover office access and quality, migration readiness, and repeatable local release checks. There is no claim of production readiness or live staging sign-off. No database migration, dependency installation, customer communication, billing change at the provider or deployment was performed.

## Phase 8 — Access and application quality

- In `src/auth.ts` an office switch requests an office ID. The active membership supplies the office name and role. Membership selection excludes deleted users. `src/lib/auth-helpers.ts:9–23` separates billing recovery from subscribed office operations. Callers of the shared office context redirect to billing on expiry. Production retains its separate existing path. This does not establish subscription coverage for every API and buyer route.
- `src/lib/subscription-gate.ts` rejects a prefetched subscription from another office. Missing or invalid trial and grace dates give no access. The existing three-day past-due period remains. Historical past-due dates need reconciliation against the provider.
- Billing management is reserved for the office owner. MD and marketing head titles alone do not confer billing rights. The billing page remains available after expiry. Other employees get a contact-owner notice. See `src/app/actions/billing.ts:8,53` and `src/app/dashboard/billing`.
- The monthly offer on the dashboard now says $200 per office, matching the supplied pricing. The pre-existing $2,149 annual option remains. An unverified discount label was removed. These are displayed prices only. Confirm actual checkout amounts before release. The success page uses the stored active subscription and no longer prints an assumed payment amount or current timestamp as a receipt.
- `src/app/api/webhooks/lemonsqueezy/route.ts:13` and `src/lib/billing-events.ts:19` separate subscription events from invoice events. The handler refreshes current state through the provider, checks subscription identity, store, plan variant, mode and customer, and conditions writes on the prior database version. Invoices do not replace subscription IDs. A paid invoice with a supplied total is required for the receipt email. Duplicate payment deliveries can still repeat emails. Legacy broken subscription IDs and missing office subscription rows require reconciliation. Test checkout, webhook retries and provider availability in staging.
- The integration expects the configured store and monthly or yearly variant and requires API access to retrieve current subscriptions. Set the test-mode option only for a dedicated provider test environment. Check the event subscriptions against [Lemon Squeezy event types](https://docs.lemonsqueezy.com/help/webhooks/event-types). The same provider notice announces shutdown on March 31, 2027. Confirm the continuity plan before commercial rollout.
- `src/app/actions/settings.ts:12–76` limits and trims office and bank fields. These checks do not verify bank ownership or account validity. `src/app/actions/inventory.ts` validates quantities and prevents stale adjustments from silently overwriting a changed stock total. The inventory page and fabric listing follow owner-only office navigation. Production employees continue using their assigned floor workspace.
- TypeScript catch handling, JSX text, database client reuse and typed queries were updated. The legacy invoice file was converted from UTF-16 to UTF-8 without removing it. The merchandising page displays an error if its query fails. No lint rule was disabled.

## Phase 9 — Offline migration review

See [migration review](MIGRATION_REVIEW.md). Six migrations declare 20 tables against 63 required tables. There are 45 missing table names and two history-only names. The comparison also found 57 differing column declarations across shared tables. The current history cannot reproduce the expected application schema. The report is static and does not describe the contents of a running office database.

## Phase 10 — Verification

Run `node scripts/verify-release.mjs` for tests, TypeScript, Prisma validation, offline history comparison and ESLint. The command reports all stages and returns a failing exit status if any check fails. It does not deploy, start the web server or apply migrations.

| Check | Observed outcome |
| --- | --- |
| Regression tests | 48 passed, 0 failed |
| TypeScript and Prisma validation | Passed |
| Offline migration comparison | Failed, see Phase 9 |
| ESLint across src, tests and scripts | 441 errors and 357 warnings across 212 files scanned. Phase 7 reported 674 errors and 371 warnings across 209 files. |
| Focused lint | Passed with zero warnings for the library directory, authentication, onboarding, billing, settings and inventory actions, billing webhook and pages, dashboard layout, merchandising and inventory pages, sidebar, subscription gate, old invoice component, scripts and tests |
| Isolated production build | Next.js 16.2.9 Turbopack compiled and generated 44 of 44 static pages. No project environment files were copied. |
| Local HTTP checks | Sign-in returned 200. Signed-out dashboard and dashboard billing each returned 307 to sign-in. The temporary loopback server stopped after checks. |
| Git whitespace check | Passed |

The build and HTTP checks were run separately from the release script. A passing build cannot establish data correctness. The release command exited with status 1 because of the two failing stages.

## Required staging checks

| Acceptance check | Remaining evidence |
| --- | --- |
| Office identity | Switch offices, remove membership, deactivate a user and verify session handling from two browsers |
| Team scope | Use separate owner, MD, head, team leader, merchandiser, assistant and production accounts. Compare lists, detail, dashboards and exports with known assignments |
| Ownership | Assign historical standalone records, revoke access and race transfers against conversions and employee handover |
| Billing | Verify real test-mode checkout amounts, trial and grace boundaries, cancelled or paused subscriptions, payment recovery, duplicate and delayed notifications, and owner-only portal access |
| Operations | Verify inquiry, price approval, samples, purchasing, stock adjustments, QC holds and partial shipments through final dispatch |
| Deployment | Reconcile the migration ledger, rehearse backup restore, repeat the build with staging configuration and verify PDF generation, email and file storage |

The test suite uses synthetic data, mocked persistence and simulated provider responses. Authenticated end-to-end checks and PostgreSQL concurrency have not been verified. No staging destination was supplied.
