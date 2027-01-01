# Phase 5 – Inquiry ownership through production

## Activation and compatibility

Review `prisma/migrations/20261225110000_inquiry_teams/migration.sql` after reconciling the historical schema and the Phase 2–4 migrations. The migration creates InquiryDesk with one team per inquiry per supplier office. Multiple suppliers responding to one buyer can use different teams. Generate the matching Prisma client for the deployment. No SQL was applied and no historical records were reassigned during development.

Until InquiryDesk exists, individual assignments still work and the team picker stays hidden. Visibility tightens when the application code is deployed. Management should review unassigned inquiries, legacy quotes, old supplier approvals and open pre-production samples before rollout.

## Workflow

1. Management opens **Buyer Inquiries**, chooses the responsible team if applicable, then selects an active employee. A team leader may change the employee within a led team. Ordinary members see their own work. Shared buyer names do not grant additional inquiry access.
2. The assigned employee prepares supplier prices. Saving after submission creates a fresh draft. Draft submission and approval use both the response ID and its saved timestamp. Buyers receive published quotes without supplier costing and internal comments. A buyer can accept the current published response.
3. In the separate merchandising quotation workflow, the MD or marketing head sends the current pricing revision and records commercial acceptance after negotiation. This is a staff-recorded buyer decision. Changing prices creates a new revision requiring renewed approval. Enter actual size quantities within the accepted tier.
4. Conversion of a portal inquiry requires a buyer or authorized supplier employee, an accepted and approved response, a delivery date and quantities. It retains the generated internal PO numbering convention. Commercial quotation conversion requires the buyer PO number. Both paths create production stages and a time-and-action schedule transactionally, using the existing stage library and milestone offsets. An assigned inquiry passes its team and employee to the order. If an accepted portal inquiry has no assigned employee it remains with management. Unlinked costing sheets and samples for that inquiry in the converting office are attached.
5. Milestones follow the responsible order employee. Authorized order staff can coordinate and record buyer sample feedback. The recorded staff identity comes from the session. This is manual evidence of buyer feedback. The application does not independently verify the buyer’s decision. Management or the responsible leader releases required production samples. An active unreleased or held gate blocks output, shipment release and dispatch. Ordinary samples do not block output.
6. Reassigning an order transfers open milestones and active samples. Completed milestones retain their attribution. A departing employee's successor must cover the relevant inquiry teams.

## Staging checks

- [ ] Use two supplier offices for one inquiry. Confirm that leaders see only led teams and that a peer with the same buyer cannot open another employee's inquiry or attachment.
- [ ] Test reassignment from two tabs. Remove an employee and confirm stale screens cannot submit their old work.
- [ ] Change a price during review. Confirm that an older response or revision cannot be released, accepted or converted. Check buyer list, detail, activity and comments.
- [ ] Convert through both paths. Compare actual sizes, prices, employee, team, samples, cost sheets, production stages and milestone dates. Race two conversions and verify only one commits.
- [ ] Place a hold, approve and release a required sample. Verify output and dispatch stay blocked while any required gate is outstanding. Create another revision to confirm release resets.
- [ ] Confirm legacy approved responses without approval metadata and inquiries missing dates are reconciled before attempting conversion.

## Boundaries

The change does not backfill historic ownership or add independent employee assignments to standalone quotations and costing sheets without an inquiry or order link. Those records retain their existing marketing-office scope. Production gates operate at order level. Milestone responsibility follows the order assignment. No separate per-milestone delegation workflow was added. Tests use isolated modules and simulated persistence. Live PostgreSQL concurrency, migrations, browser sessions and notifications require staging verification.
