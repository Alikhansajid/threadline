BEGIN;
ALTER TABLE "TeamInvite" ADD COLUMN "title" "OfficeTitle";
ALTER TABLE "TeamInvite" ADD COLUMN "leadTeamId" TEXT;
ALTER TABLE "TeamInvite" ADD CONSTRAINT "TeamInvite_leadTeamId_organizationId_fkey" FOREIGN KEY ("leadTeamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
