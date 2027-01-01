BEGIN;
CREATE TYPE "BillingInterval" AS ENUM ('monthly', 'yearly');
ALTER TABLE "Subscription" ADD COLUMN "billingInterval" "BillingInterval";
ALTER TABLE "Subscription" ADD COLUMN "currentPeriodStart" TIMESTAMP(3);
COMMIT;
