-- First-party site analytics: page views, newspaper reads and downloads, shown
-- on /admin/analytics.
--
-- Hand-written like the other recent migrations. Additive only: one new table,
-- no existing table is altered and no rows are inserted.

-- ── Table ────────────────────────────────────────────────────────────────
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    -- Anonymous random id from the ss_vid cookie; never tied to a user row.
    "visitorId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "refId" TEXT,
    "referrer" TEXT,
    "device" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- Every dashboard query is a time window over one event type.
CREATE INDEX "AnalyticsEvent_type_createdAt_idx" ON "AnalyticsEvent"("type", "createdAt");

-- "Was this visitor seen before the window?" for returning visitors.
CREATE INDEX "AnalyticsEvent_visitorId_createdAt_idx" ON "AnalyticsEvent"("visitorId", "createdAt");

CREATE INDEX "AnalyticsEvent_refId_idx" ON "AnalyticsEvent"("refId");

-- Supabase exposes `public` through PostgREST; see 20261107000000_enable_rls.
ALTER TABLE "AnalyticsEvent" ENABLE ROW LEVEL SECURITY;
