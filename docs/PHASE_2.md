# Phase 2 office teams and order access

## Activation

The workspace lives at `/dashboard/teams`. Without the five team tables it shows a setup notice and the previous assignment workflow remains available. Existing employee titles and team allocations are not inferred from historic orders.

1. Reconcile the actual database schema and migration history against the baseline in THREADLINE_AUDIT.md before deployment. The historical migration files do not describe the whole application. Review the additive SQL under `prisma/migrations/20261224190000_office_teams` in a disposable staging copy first. No migration was applied during implementation.
2. Deploy with the matching generated Prisma client. Verify all five tables, tenant foreign keys, order uniqueness and grant date constraints. Partial table installation is unsupported.
3. As owner, use **Teams & work → Manage teams** to designate the managing director or marketing head immediately. Once team support is enabled, even an owner needs one of these titles to send or accept prices.
4. Create teams, add members and leaders, then open the Office tab and assign each order. The team and employee are independently optional during rollout. An order without either is visible to management and retains the existing production access rules.
5. Test the following scenarios with distinct accounts in two staging offices before release. Run `node --test tests/access.test.mjs` for the isolated checks.

## Acceptance checklist

- [ ] The owner, MD and marketing head see office orders. Only owners change designations or complete a departure.
- [ ] A leader of two teams sees both teams and personal orders. Membership in another team alone reveals no orders. Leaders can reassign within a led team and manage its buyer access. Only management can move work between teams.
- [ ] Two merchandisers working for the same buyer cannot open each other's assigned orders through direct order links. Check linked documents, quotations, costing, invoices and packing records.
- [ ] An explicit view grant shows a summary only. Assistant access adds linked costs, selling price and margin. A lead cannot receive an outside-team grant.
- [ ] Leave coverage preserves the original assignee. A substitute can record a follow-up during the inclusive UTC dates. Verify expiry, early revocation and reassignment end access.
- [ ] Handover transfers orders, inquiries, supplier responses' recipient assignments and sample requests. Confirm the old session loses office access, history remains and pending employee invitations expire. Reappoint team leadership separately.
- [ ] Replay a stale assignment and attempt a cross-office selection. Verify neither produces a partial write. Confirm a failed transaction leaves membership and allocations unchanged.

## Boundaries

Production department visibility still follows the earlier office scope. Unlinked commercial records remain office-wide within marketing. A reused costing sheet keeps its first order link. Legacy orders without a linked sheet have no assistant financial snapshot. Standalone inquiries, legacy reports, activity feeds, procurement approvals and production assignments need separate end-to-end verification. The isolated tests substitute database calls and do not verify PostgreSQL behavior or live browser sessions.
