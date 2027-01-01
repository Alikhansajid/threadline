-- CreateEnum
CREATE TYPE "OfficeTitle" AS ENUM ('MANAGING_DIRECTOR', 'MARKETING_HEAD', 'MERCHANDISING_MANAGER', 'SENIOR_MERCHANDISER', 'MERCHANDISER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "WorkAccess" AS ENUM ('VIEW', 'COVER', 'ASSIST');

-- CreateTable
CREATE TABLE "OfficePosition" (
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" "OfficeTitle" NOT NULL,

    CONSTRAINT "OfficePosition_pkey" PRIMARY KEY ("userId","organizationId")
);

-- CreateTable
CREATE TABLE "OfficeTeam" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "OfficeTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamSeat" (
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leads" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TeamSeat_pkey" PRIMARY KEY ("teamId","userId")
);

-- CreateTable
CREATE TABLE "TeamAllocation" (
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "TeamAllocation_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "WorkGrant" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "issuerId" TEXT NOT NULL,
    "kind" "WorkAccess" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkGrant_window" CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt"),
    CONSTRAINT "WorkGrant_cover_end" CHECK ("kind" <> 'COVER' OR "endsAt" IS NOT NULL),
    CONSTRAINT "WorkGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTeam_id_organizationId_key" ON "OfficeTeam"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTeam_organizationId_name_key" ON "OfficeTeam"("organizationId", "name");

-- CreateIndex
CREATE INDEX "TeamSeat_organizationId_userId_idx" ON "TeamSeat"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "TeamAllocation_organizationId_teamId_idx" ON "TeamAllocation"("organizationId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamAllocation_orderId_organizationId_key" ON "TeamAllocation"("orderId", "organizationId");

-- CreateIndex
CREATE INDEX "WorkGrant_organizationId_recipientId_revokedAt_idx" ON "WorkGrant"("organizationId", "recipientId", "revokedAt");

-- CreateIndex
CREATE INDEX "WorkGrant_organizationId_orderId_idx" ON "WorkGrant"("organizationId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_id_organizationId_key" ON "Order"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "OfficePosition" ADD CONSTRAINT "OfficePosition_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTeam" ADD CONSTRAINT "OfficeTeam_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeat" ADD CONSTRAINT "TeamSeat_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeat" ADD CONSTRAINT "TeamSeat_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamAllocation" ADD CONSTRAINT "TeamAllocation_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamAllocation" ADD CONSTRAINT "TeamAllocation_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_recipientId_organizationId_fkey" FOREIGN KEY ("recipientId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_issuerId_organizationId_fkey" FOREIGN KEY ("issuerId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
