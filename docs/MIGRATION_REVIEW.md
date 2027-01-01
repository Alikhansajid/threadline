# Threadline migration history review

**Historical review of the archived migrations.** Fresh installations now use `prisma/release-migrations` via Prisma configuration. The six recorded migrations create 20 distinct tables. Prisma declares 63. Only 18 table names overlap. This comparison says nothing about which tables already exist on a hosted database.

Run `node scripts/check-migrations.mjs --legacy` from the project root. The script asks Prisma to render the schema from empty into a temporary SQL file, reads the checked-in migration files and removes its temporary output. No SQL runs against a database. A nonzero exit flags differences or statements requiring manual review. This is a static comparison for the current generated SQL format. Index and constraint names, statement formatting and default expressions can produce differences. It does not simulate PostgreSQL, inspect data, verify arbitrary check constraints or reconcile deployment metadata.

## Deployment blockers

- The initial migration uses Clerk membership identifiers. Current team foreign keys require the office and internal user ID together. See `prisma/migrations/20260617144848_init/migration.sql` and `prisma/migrations/20261224190000_office_teams/migration.sql`.
- The operations migration alters a missing enum. Subsequent migrations also need tables with matching composite unique keys. See the references below.
- The initial subscription table uses Stripe fields and different plan labels. The current application uses Lemon Squeezy identifiers. Decide how to reconcile historical customer and subscription references against the authoritative data before modifying any deployment.
- The schema has no complete migration path from the initial order layout to separate stages, line items and progress logs. Keep historical order data intact until the mapping is verified.

## Missing prerequisites by migration

- 20261225090000_operations alters absent enum RequisitionStatus
- 20261225090000_operations indexes absent table ExternalOrder
- 20261225090000_operations references absent table ExternalOrder
- 20261225100000_shipments indexes absent table PackingList
- 20261225100000_shipments references absent table PackingList
- 20261225110000_inquiry_teams references absent table Inquiry
- 20261225120000_commercial_ownership indexes absent table InvoiceRecord
- 20261225120000_commercial_ownership indexes absent table CostingSheet
- 20261225120000_commercial_ownership indexes absent table Quotation
- 20261225120000_commercial_ownership references absent table CostingSheet
- 20261225120000_commercial_ownership references absent table Quotation
- 20261225120000_commercial_ownership references absent table InvoiceRecord
- 20261225120000_commercial_ownership references absent table PackingList

## Schema differences

The following 45 target tables have no creation statement in the recorded history.

`User`, `Account`, `Session`, `VerificationToken`, `PasswordResetToken`, `EmailVerificationToken`, `BuyerProfile`, `OrderBuyerAccess`, `StageTemplate`, `OrderStage`, `OrderLineItem`, `StageProgressLog`, `YarnInventoryItem`, `TeamInvite`, `InvoiceRecord`, `CostingSheet`, `AuditLog`, `TaTemplate`, `TaTemplateMilestone`, `OrderTaSchedule`, `MilestoneExecution`, `SampleRequest`, `SampleRevision`, `Inquiry`, `InquiryRecipient`, `InquirySupplierResponse`, `InquiryStyle`, `InquiryAttachment`, `InquiryComment`, `InquiryApprovalSnapshot`, `InquiryActivityEvent`, `Quotation`, `QuotationRevision`, `QuotationSlab`, `StyleBOM`, `BOMItem`, `MaterialRequisition`, `RequisitionItem`, `PackingList`, `CartonItem`, `ExportDocumentPackage`, `ExternalFactory`, `ExternalOrder`, `ExternalOrderTracking`, `OrderVisibilityRule`

The two history-only tables are OrderStageHistory and BuyerInvite. Their presence does not authorize deletion.

| Shared table | Missing, additional or changed columns |
| --- | --- |
| Organization | invoicePrefix, invoiceSequence, bankBeneficiaryName, bankName, bankAccountNo, bankSwift, bankIban, clerkOrgId |
| OrgMembership | userId, updatedAt, deletedAt, clerkUserId |
| Order | createdByUserId, buyerRepresentative, poNumber, proformaInvoiceNo, paymentTerms, incoterms, portOfLoading, deletedAt, buyerViewCount, lastBuyerViewAt, brand, department, season, productCategory, orderStatus, holdReason, priority, merchandiserUserId, productionReadinessPct, totalCbm, cartonsCount, shipmentReadinessPct, garmentStyle, quantity, sizesBreakdown, fabricType, fabricGsm, currentStage |
| OrderDocument | organizationId, createdAt, updatedAt |
| FabricInventoryItem | createdAt, deletedAt |
| Subscription | lemonSqueezyCustomerId, lemonSqueezySubscriptionId, lemonSqueezyOrderId, lemonSqueezyVariantId, plan, stripeCustomerId, stripeSubscriptionId |
| NotificationLog | buyerInviteId, subject, errorMessage, createdAt, updatedAt |

Missing enums include InviteStatus, TaMilestoneType, TaStatus, SampleType, SampleStatus, InquiryStatus, QuotationStatus, Incoterm, MaterialCategory, RequisitionCategory, RequisitionStatus, PackingType, PackageStatus. The existing OrgRole and PlanTier values differ. The initial OrderStage enum shares its name with a current table.

## Staging reconciliation checklist

1. Obtain a verified backup and a disposable, isolated staging copy. Compare its schema and migration ledger to both sources above. Record installed phases before drafting SQL.
2. Separate the clean-install baseline from the upgrade path. Preserve already-applied migration files. Check older identities, duplicate memberships, owner counts, document links, order totals, role mappings and plan mappings before defining data transformations.
3. Review SQL-only constraints, especially the single-record commercial ownership check and office membership foreign keys. Rehearse a fresh install and a data-preserving upgrade separately. Compare row counts, indexes and foreign keys and test restoration.
4. Repeat the office, order, commercial ownership, handover, production, billing and dispatch acceptance tests. Keep release blocked until these checks and the migration ledger agree.
