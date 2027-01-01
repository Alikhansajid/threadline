-- Include inside the same transaction as the 5 additive office migrations.
-- Existing null dates must be reconciled with verifiable records before running.
ALTER TABLE "CartonItem" ALTER COLUMN "cartonNumberStart" DROP NOT NULL,
    ALTER COLUMN "cartonNumberEnd" DROP NOT NULL;
ALTER TABLE "PackingList" ALTER COLUMN "packingDate" SET NOT NULL;
