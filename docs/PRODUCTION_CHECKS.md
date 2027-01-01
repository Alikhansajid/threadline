# Threadline production checks

This report supersedes the local results in PHASE_11_12_13.md. The application has been tested locally against disposable data. It has not been deployed or certified for live use.

## Release gates

| Check | Result |
| --- | --- |
| Source, tests and scripts | 218 files, zero ESLint warnings or errors. The release gate now fails on warnings. |
| Regression suite | 52 tests including email, storage and subscription provider simulations |
| TypeScript and Prisma | Passed. 63 application tables in the active history and schema |
| Production build | Next.js generated 44 of 44 static pages from an isolated copy without project environment files |
| PostgreSQL | Fresh and repeat deploy, historical upgrade rehearsal, rollback, isolation and concurrent transfers passed |
| Authenticated HTTP | 12 synthetic accounts passed. The buyer signed in after shipment and opened the converted order. |
| Restore | A synthetic custom-format dump restored into another database in the temporary cluster. The test checked the dispatched total and migration ledger. |

## What changed

- Unused bindings, obsolete handlers and redundant state were removed. Image elements use Next Image with explicit dimensions. Remote avatars retain their existing sources. No warning suppressions were added.
- The merchandising New Inquiry button now opens a form, saves through the existing office action and selects the inquiry for quoting. The server checks the email and required fields. Office entries use a separate MAN prefix to avoid collisions with buyer submissions. See src/components/MerchandisingClient.tsx around line 2302 and src/app/actions/quotation.ts around line 18.
- A buyer lacking a profile gets a message during submission instead of reaching the buyer-access foreign key failure during conversion. See src/app/actions/inquiry.ts around line 479. When a profile is completed after drafting, submission refreshes the linked profile and buyer name. The test verifies both the database value and the displayed company name. Older already-submitted records without a profile may still need reconciliation.

## Workflow evidence

The action harness in scripts/test-workflow.mjs runs TypeScript server actions using real Prisma transactions against a disposable local PostgreSQL database. It supplies synthetic identities and substitutes Next cache, external delivery, file writes and activity helpers. Separate HTTP checks in scripts/verify-pages.mjs exercise ordinary sign-in and server-rendered page responses from the production build. These tests do not click through every client-side control.

| Stage | Evidence |
| --- | --- |
| Inquiry and pricing | A senior merchandiser creates a separate manual inquiry and invalid email is refused. Buyer requests 100 cotton tees. Marketing head assigns the team and merchant. The merchant quotes USD 5. Team leader approval is declined. MD approves and the buyer accepts. Conversion retains quantity and merchant. |
| Materials | A seeded draft yarn requisition is submitted by the merchant. A merchandising manager with team leadership approves and issues it. Cumulative receipts move from 10 to 30 kg. BOM creation and inventory accounting are outside this scenario. |
| Sample | An unassigned assistant, senior merchandiser and another office cannot read the sample. Output is blocked pending release. The merchant records internal review, dispatch, delivery and buyer approval. The leader releases the sample. This records an external decision through staff, not an independent buyer sample approval. |
| Production | The owner assigns the production employee. The employee reports 100 units at every generated stage. The floor page displays the assigned work reference with buyer and PO hidden. |
| Shipment | Ten cartons of ten are finalized. The head sets up inspection. A hold blocks release despite a document reference. After inspection passes, the MD releases shipping. The coordinator dispatches 40, an attempt at 61 fails, and the final 60 complete the order. This uses a document reference without generating a carrier document. |
| Scope | Owner, MD and head see office orders. Team leaders see their team. An employee with a view grant sees it under Shared with me and it stays out of the regular order list. Another office retains its own records. |

## Repeating the checks

Run `npm run verify:release` and `npm run test:postgres`. PostgreSQL 17 command-line tools, including pg_dump and pg_restore, were used. The latter command creates and removes a loopback cluster. Its target is generated internally. The optional HTTP run uses `node scripts/test-postgres.mjs --http verify-XXXXXX` with the name of a fresh isolated build directory under .next. Build that directory from copies of src, public, package.json, next.config.ts, next-env.d.ts, tsconfig.json and postcss.config.mjs with no environment files or production configuration. The HTTP test supplies disposable connection settings at runtime.

## Before live traffic

- Verify the deployment's HTTPS URL, authentication callbacks, billing test mode and actual USD 200 monthly office variant in isolated staging. Exercise checkout, renewal, cancellation, failed payment and webhook delivery. Confirm the same office subscription covers additional staff.
- Use approved test recipients and a test storage bucket to check actual delivery, upload, viewing and deletion. Local mocks do not establish provider connectivity.
- Exercise interactive forms, file inputs, sample revisions, BOM creation, inventory, invoices and printed export documents in real browsers. Verify the assignments of existing staff and historical records. No business data was backfilled.
- Rehearse restore and deployment rollback with an authorized backup in isolation, review monitoring, and verify the running deployment. The synthetic restore does not establish recoverability of the live service.
