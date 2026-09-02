import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  const { prisma } = await import('./src/lib/prisma');
  
  try {
    // Create tables if they don't exist yet via DDL
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "InquiryRecipient" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "inquiryId" TEXT NOT NULL REFERENCES "Inquiry"("id") ON DELETE CASCADE,
        "supplierOrgId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT,
        "assignedUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
        "assignedAt" TIMESTAMP(3),
        "assignedByUserId" TEXT,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "declineReason" TEXT,
        "declineNotes" TEXT,
        "viewedAt" TIMESTAMP(3),
        "submittedAt" TIMESTAMP(3),
        "ownerApprovedAt" TIMESTAMP(3),
        "ownerApprovedByUserId" TEXT,
        "internalNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await prisma.$executeRawUnsafe(`
      CREATE UNIQUE INDEX IF NOT EXISTS "InquiryRecipient_inquiryId_supplierOrgId_key" ON "InquiryRecipient"("inquiryId", "supplierOrgId");
      CREATE INDEX IF NOT EXISTS "InquiryRecipient_inquiryId_idx" ON "InquiryRecipient"("inquiryId");
      CREATE INDEX IF NOT EXISTS "InquiryRecipient_supplierOrgId_idx" ON "InquiryRecipient"("supplierOrgId");
      CREATE INDEX IF NOT EXISTS "InquiryRecipient_assignedUserId_idx" ON "InquiryRecipient"("assignedUserId");
      CREATE INDEX IF NOT EXISTS "InquiryRecipient_status_idx" ON "InquiryRecipient"("status");
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "InquirySupplierResponse" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "recipientId" TEXT NOT NULL REFERENCES "InquiryRecipient"("id") ON DELETE CASCADE,
        "inquiryId" TEXT NOT NULL,
        "supplierOrgId" TEXT NOT NULL,
        "version" INTEGER NOT NULL DEFAULT 1,
        "status" TEXT NOT NULL DEFAULT 'DRAFT',
        "quotedPrice" DOUBLE PRECISION,
        "currency" TEXT NOT NULL DEFAULT 'USD',
        "moq" INTEGER,
        "leadTimeDays" INTEGER,
        "sampleLeadTimeDays" INTEGER,
        "paymentTerms" TEXT,
        "deliveryTerms" TEXT,
        "validityDays" INTEGER DEFAULT 30,
        "validUntil" TIMESTAMP(3),
        "supplierNotes" TEXT,
        "changeRequestNotes" TEXT,
        "styleQuotes" JSONB,
        "internalCosting" JSONB,
        "attachments" JSONB,
        "submittedAt" TIMESTAMP(3),
        "approvedAt" TIMESTAMP(3),
        "approvedByUserId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "InquirySupplierResponse_recipientId_idx" ON "InquirySupplierResponse"("recipientId");
      CREATE INDEX IF NOT EXISTS "InquirySupplierResponse_inquiryId_idx" ON "InquirySupplierResponse"("inquiryId");
      CREATE INDEX IF NOT EXISTS "InquirySupplierResponse_supplierOrgId_idx" ON "InquirySupplierResponse"("supplierOrgId");
      CREATE INDEX IF NOT EXISTS "InquirySupplierResponse_status_idx" ON "InquirySupplierResponse"("status");
    `);

    await prisma.$executeRawUnsafe(`
      ALTER TABLE "InquiryComment" ADD COLUMN IF NOT EXISTS "recipientId" TEXT REFERENCES "InquiryRecipient"("id") ON DELETE CASCADE;
      CREATE INDEX IF NOT EXISTS "InquiryComment_recipientId_idx" ON "InquiryComment"("recipientId");
    `);

    await prisma.$executeRawUnsafe(`
      ALTER TABLE "InquiryActivityEvent" ADD COLUMN IF NOT EXISTS "recipientId" TEXT;
      CREATE INDEX IF NOT EXISTS "InquiryActivityEvent_recipientId_idx" ON "InquiryActivityEvent"("recipientId");
    `);

    // Merchandising Suite Schema Extensions
    await prisma.$executeRawUnsafe(`
      -- 1. Order Extensions
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "brand" TEXT;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "department" TEXT;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "season" TEXT;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "productCategory" TEXT;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "orderStatus" TEXT DEFAULT 'CONFIRMED';
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "holdReason" TEXT;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "priority" TEXT DEFAULT 'NORMAL';
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "merchandiserUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "productionReadinessPct" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "totalCbm" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cartonsCount" INTEGER DEFAULT 0;
      ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shipmentReadinessPct" DOUBLE PRECISION DEFAULT 0;

      CREATE INDEX IF NOT EXISTS "Order_merchandiserUserId_idx" ON "Order"("merchandiserUserId");
      CREATE INDEX IF NOT EXISTS "Order_orderStatus_idx" ON "Order"("orderStatus");
      CREATE INDEX IF NOT EXISTS "Order_priority_idx" ON "Order"("priority");

      -- 2. T&A Extensions
      ALTER TABLE "TaTemplateMilestone" ADD COLUMN IF NOT EXISTS "responsibleRole" TEXT;
      ALTER TABLE "TaTemplateMilestone" ADD COLUMN IF NOT EXISTS "isCriticalPath" BOOLEAN DEFAULT false;

      ALTER TABLE "OrderTaSchedule" ADD COLUMN IF NOT EXISTS "workingDaysConfig" JSONB DEFAULT '{"workDays":[1,2,3,4,5,6],"holiday":0}';

      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "responsibleUserId" TEXT;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "responsibleDepartment" TEXT;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "blockerReason" TEXT;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "isBlocked" BOOLEAN DEFAULT false;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "isCriticalPath" BOOLEAN DEFAULT false;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "dependencyExecutionId" TEXT;
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "historyLogs" JSONB DEFAULT '[]';
      ALTER TABLE "MilestoneExecution" ADD COLUMN IF NOT EXISTS "workingDaysOffset" INTEGER;

      -- 3. Sample Extensions
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "season" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "colorway" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "size" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "dispatchDeadline" TIMESTAMP(3);
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "approvalDeadline" TIMESTAMP(3);
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "buyerFeedback" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "merchandiserNotes" TEXT;

      -- 4. BOM & Material Indent Extensions
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "availableStockQty" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "reservedStockQty" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "shortageQty" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "readinessStatus" TEXT DEFAULT 'REQUIRED';
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "unitPrice" DOUBLE PRECISION;
      ALTER TABLE "BOMItem" ADD COLUMN IF NOT EXISTS "totalCost" DOUBLE PRECISION;

      ALTER TABLE "MaterialRequisition" ADD COLUMN IF NOT EXISTS "productionReadinessImpact" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "RequisitionItem" ADD COLUMN IF NOT EXISTS "notes" TEXT;

      -- 5. Export Packing Extensions
      ALTER TABLE "PackingList" ADD COLUMN IF NOT EXISTS "orderedVsPackedVariance" INTEGER DEFAULT 0;

      ALTER TABLE "CartonItem" ADD COLUMN IF NOT EXISTS "cbmPerCarton" DOUBLE PRECISION;
      ALTER TABLE "CartonItem" ADD COLUMN IF NOT EXISTS "packedPcs" INTEGER;
      ALTER TABLE "CartonItem" ADD COLUMN IF NOT EXISTS "ratioDetails" JSONB;

      -- 6. Sample Lifecycle Upgrade Extensions
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "sampleNumber" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "customType" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "priority" TEXT DEFAULT 'NORMAL';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "isHold" BOOLEAN DEFAULT false;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "holdReason" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "isProductionGate" BOOLEAN DEFAULT false;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "isProductionReleased" BOOLEAN DEFAULT false;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "productionReleasedAt" TIMESTAMP(3);
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "productionReleasedByUserId" TEXT;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "sampleCostUSD" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "responsibleDepartment" TEXT DEFAULT 'Sampling';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "measurementSpecs" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "measurementVersion" TEXT DEFAULT 'V1';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "sampleImages" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "internalReviewChecklist" JSONB DEFAULT '{}';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "buyerChangeRequests" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "requestsTasks" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRequest" ADD COLUMN IF NOT EXISTS "commentsThread" JSONB DEFAULT '[]';

      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "revisionReasonCategory" TEXT;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "revisionReasonText" TEXT;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "requestedChangesSummary" TEXT;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "developmentNotes" TEXT;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "internalReviewChecklist" JSONB DEFAULT '{}';
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "measurementSpecs" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "sampleImages" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "sampleAttachments" JSONB DEFAULT '[]';
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "internalCost" DOUBLE PRECISION DEFAULT 0;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "trackingStatus" TEXT DEFAULT 'NOT_DISPATCHED';
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "expectedDeliveryAt" TIMESTAMP(3);
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "deliveryRecipient" TEXT;
      ALTER TABLE "SampleRevision" ADD COLUMN IF NOT EXISTS "proofOfDeliveryUrl" TEXT;
    `);

    // Enum values additions in Postgres (wrap with exception handling)
    const enumAdditions = [
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'FABRIC_BOOKING'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'FABRIC_IN_HOUSE'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'TRIMS_IN_HOUSE'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'PP_APPROVAL'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'WASH_APPROVAL'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'SEWING_START'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'FINISHING_START'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'PACKING_START'`,
      `ALTER TYPE "TaMilestoneType" ADD VALUE IF NOT EXISTS 'SHIPMENT_BOOKING'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'DEVELOPMENT_SAMPLE'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'SALESMAN'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'PHOTO'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'WASH_SAMPLE'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'LAB_DIP'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'STRIKE_OFF'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'TRIM_APPROVAL'`,
      `ALTER TYPE "SampleType" ADD VALUE IF NOT EXISTS 'CUSTOM'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'DRAFT'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'INTERNAL_REVIEW'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'REVISION_INTERNAL'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'READY_FOR_DISPATCH'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'IN_TRANSIT'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'DELIVERED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'BUYER_REVIEW'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'REJECTED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'REVISION_REQUIRED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'CANCELLED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'SUPERSEDED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'PRODUCTION_RELEASED'`,
      `ALTER TYPE "SampleStatus" ADD VALUE IF NOT EXISTS 'ON_HOLD'`,
    ];

    for (const sql of enumAdditions) {
      try {
        await prisma.$executeRawUnsafe(sql);
      } catch (e) {
        // Postgres error if value exists or not in transaction
      }
    }

    console.log("Database schema synced successfully!");
    
    // Test inquiry query with recipients
    const testInquiries = await prisma.inquiry.findMany({
      take: 5,
      include: {
        recipients: {
          include: {
            supplierOrg: true,
            responses: true,
          }
        },
        styles: true,
      },
    });
    console.log("Successfully queried inquiries with recipients. Count:", testInquiries.length);

    // Test order query with line items
    const testOrders = await prisma.order.findMany({
      take: 5,
      include: {
        lineItems: true,
      },
    });
    console.log("Successfully queried orders with line items. Count:", testOrders.length);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
