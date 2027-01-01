-- AlterEnum
ALTER TYPE "RequisitionStatus" ADD VALUE 'APPROVED';

-- CreateTable
CREATE TABLE "FloorAssignment" (
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "showBuyer" BOOLEAN NOT NULL DEFAULT false,
    "showPo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "FloorAssignment_pkey" PRIMARY KEY ("orderId","userId")
);

-- CreateTable
CREATE TABLE "SupplierReporter" (
    "organizationId" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "SupplierReporter_pkey" PRIMARY KEY ("externalOrderId")
);

-- CreateIndex
CREATE INDEX "FloorAssignment_organizationId_userId_idx" ON "FloorAssignment"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "SupplierReporter_organizationId_userId_idx" ON "SupplierReporter"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierReporter_externalOrderId_organizationId_key" ON "SupplierReporter"("externalOrderId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalOrder_id_organizationId_key" ON "ExternalOrder"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "FloorAssignment" ADD CONSTRAINT "FloorAssignment_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FloorAssignment" ADD CONSTRAINT "FloorAssignment_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReporter" ADD CONSTRAINT "SupplierReporter_externalOrderId_organizationId_fkey" FOREIGN KEY ("externalOrderId", "organizationId") REFERENCES "ExternalOrder"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReporter" ADD CONSTRAINT "SupplierReporter_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
