# Operations, quality and dispatch

These changes assume Phase 2 office teams. No database migration was run during development. Reconcile the historical schema against THREADLINE_AUDIT.md before deploying. Test on a disposable copy with representative offices. Review the migrations in sequence.

1. `20261224190000_office_teams` establishes active staff designations and composite order keys.
2. `20261225090000_operations` adds employee production allocations, one reporter per supplier order and the APPROVED requisition state.
3. `20261225100000_shipments` adds inspection assignments, release status and actual dispatch entries.

Generate a matching Prisma client during deployment. Production accounts go directly to `/production`. Until the operations tables exist, reporting is unavailable. **Plan the rollout before enabling production logins.** No user is assigned automatically. Management needs to allocate every active production order and explicitly enable permitted buyer or PO identifiers. Existing production stage and deadline filters still apply. Pricing, office documents, exports and the general inventory dashboard are unavailable in the production workspace.

## Phase 3

- In **Operations**, an owner, MD or marketing head assigns staff to in-house orders. The same employee can have different buyer and PO visibility on different orders. The server checks live membership, assignment, order hold, stage visibility and available units on every output entry. Recorded progress uses the existing buyer notification flow.
- In **Merchandising**, generate requests from a bill of materials. One split per category per BOM is supported. A manager reviews requests on responsible orders. Leadership alone gives no purchasing authority. Office management can also review. The requester cannot approve their own request. A returned request goes back to draft with a reason. A different authorized reviewer approves quantities before the PO can be marked issued. This records issuance in Threadline. It does not send an external purchase order, authorize a payment or enforce spending limits. Receipt entries are cumulative.
- The owner manages external factories and orders under **Operations → Manage factories and orders**. Office management selects one employee per external order. The reporter logs a dated stage quantity, information source and optional evidence reference. The audit record captures the operator and entry time. This is separate from internal floor production. The external supplier needs no login.

## Phase 4

- Finalise one validated packing list matching the order quantity. In **Quality & dispatch**, office management assigns an inspector and shipping coordinator from marketing staff or owners. These assignments allow task-specific access and do not grant regular order editing.
- The inspector records a pass or a hold with findings. Management may place a hold. The coordinator records a document reference. When Threadline export packages exist for this list, a matching package must be selected. Otherwise the reference is external and its contents are not verified.
- Management releases only after a pass and document registration. Reassignment restarts checks. Changing the document after release requires renewed release. Active plans lock order edits and unfinalisation. Management can cancel an unshipped plan for correction after any inspection hold is resolved.
- The assigned coordinator records actual dispatches with a unique reference, UTC date and positive piece count. Partial dispatches reduce the order balance. The final dispatch completes the order and marks a matching export package dispatched. No carrier booking or automatic shipping notification is performed. Balances are order-level, without carton or size-level reconciliation. Recorded dispatches are immutable in this version.
- Reassign open inspection and shipping work before an employee leaves. External reporter responsibilities transfer during the existing employee handover.

## Staging acceptance checklist

- [ ] Exercise both migrations on the reconciled baseline. Verify composite foreign keys and transaction rollback.
- [ ] Use two offices, an unassigned employee, multiple floor assignments and revoked sessions. Check all four identifier combinations and direct document, export, search and progress requests.
- [ ] Simultaneously submit competing production quantities, requisition approvals and final dispatches. Verify only valid amounts commit and the losing session can refresh.
- [ ] Return and resubmit a request. Confirm no self-approval and no cross-team purchasing. Verify quantities and units on historical BOMs before ordering.
- [ ] Assign and replace a reporter. Check the old reporter loses access and previously recorded output stays visible.
- [ ] Check inspection holds, changes after release, external and internal document references, partial shipments, duplicate references and final completion.
- [ ] Reconcile legacy completed orders and already shipped balances before entering any historic shipments. No quantities are inferred or backfilled.

Automated checks use mocked Prisma calls and server-rendered components. They do not exercise live PostgreSQL, browser navigation, email delivery or production data.
