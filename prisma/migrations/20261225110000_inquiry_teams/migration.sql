-- CreateTable
CREATE TABLE "InquiryDesk" (
    "inquiryId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "InquiryDesk_pkey" PRIMARY KEY ("inquiryId","organizationId")
);

-- CreateIndex
CREATE INDEX "InquiryDesk_organizationId_teamId_idx" ON "InquiryDesk"("organizationId", "teamId");

-- AddForeignKey
ALTER TABLE "InquiryDesk" ADD CONSTRAINT "InquiryDesk_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryDesk" ADD CONSTRAINT "InquiryDesk_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
