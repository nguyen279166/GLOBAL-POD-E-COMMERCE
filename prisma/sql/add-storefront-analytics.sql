-- Apply before deploying analytics. Existing orders keep a NULL livePaidAt.
BEGIN;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "livePaidAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Order_livePaidAt_idx" ON "Order"("livePaidAt");
CREATE TABLE IF NOT EXISTS "TrafficDaily" (
    "day" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TrafficDaily_pkey" PRIMARY KEY ("day", "kind", "source")
);
COMMIT;
