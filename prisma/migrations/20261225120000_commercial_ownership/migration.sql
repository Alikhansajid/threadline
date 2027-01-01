-- CreateTable
CREATE TABLE "CommercialOwner" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "costingSheetId" TEXT,
    "quotationId" TEXT,
    "invoiceRecordId" TEXT,
    "packingListId" TEXT,

    CONSTRAINT "CommercialOwner_one_record" CHECK (
      num_nonnulls("costingSheetId", "quotationId", "invoiceRecordId", "packingListId") = 1
    ),
    CONSTRAINT "CommercialOwner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_costingSheetId_key" ON "CommercialOwner"("costingSheetId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_quotationId_key" ON "CommercialOwner"("quotationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_invoiceRecordId_key" ON "CommercialOwner"("invoiceRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_packingListId_key" ON "CommercialOwner"("packingListId");

-- CreateIndex
CREATE INDEX "CommercialOwner_organizationId_userId_idx" ON "CommercialOwner"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_costingSheetId_organizationId_key" ON "CommercialOwner"("costingSheetId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_quotationId_organizationId_key" ON "CommercialOwner"("quotationId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_invoiceRecordId_organizationId_key" ON "CommercialOwner"("invoiceRecordId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_packingListId_organizationId_key" ON "CommercialOwner"("packingListId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceRecord_id_organizationId_key" ON "InvoiceRecord"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CostingSheet_id_organizationId_key" ON "CostingSheet"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_id_organizationId_key" ON "Quotation"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_costingSheetId_organizationId_fkey" FOREIGN KEY ("costingSheetId", "organizationId") REFERENCES "CostingSheet"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_quotationId_organizationId_fkey" FOREIGN KEY ("quotationId", "organizationId") REFERENCES "Quotation"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_invoiceRecordId_organizationId_fkey" FOREIGN KEY ("invoiceRecordId", "organizationId") REFERENCES "InvoiceRecord"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_packingListId_organizationId_fkey" FOREIGN KEY ("packingListId", "organizationId") REFERENCES "PackingList"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
