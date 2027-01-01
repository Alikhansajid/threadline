-- CreateEnum
CREATE TYPE "InspectionState" AS ENUM ('PENDING', 'HOLD', 'PASSED', 'RELEASED');

-- CreateTable
CREATE TABLE "ShipmentPlan" (
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "packingListId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "coordinatorId" TEXT NOT NULL,
    "state" "InspectionState" NOT NULL DEFAULT 'PENDING',
    "finding" TEXT,
    "documentRef" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ShipmentPlan_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "Dispatch" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "pieces" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "shippedOn" DATE NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dispatch_pieces_positive" CHECK ("pieces" > 0),
    CONSTRAINT "Dispatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_packingListId_key" ON "ShipmentPlan"("packingListId");

-- CreateIndex
CREATE INDEX "ShipmentPlan_organizationId_inspectorId_idx" ON "ShipmentPlan"("organizationId", "inspectorId");

-- CreateIndex
CREATE INDEX "ShipmentPlan_organizationId_coordinatorId_idx" ON "ShipmentPlan"("organizationId", "coordinatorId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_orderId_organizationId_key" ON "ShipmentPlan"("orderId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_packingListId_organizationId_key" ON "ShipmentPlan"("packingListId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Dispatch_orderId_reference_key" ON "Dispatch"("orderId", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "PackingList_id_organizationId_key" ON "PackingList"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_packingListId_organizationId_fkey" FOREIGN KEY ("packingListId", "organizationId") REFERENCES "PackingList"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_inspectorId_organizationId_fkey" FOREIGN KEY ("inspectorId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_coordinatorId_organizationId_fkey" FOREIGN KEY ("coordinatorId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "ShipmentPlan"("orderId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
