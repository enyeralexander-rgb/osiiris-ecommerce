-- Migration: 01_deleted_account_log
-- Description: Adds the DeletedAccountLog table for audit and rate-limiting purposes during Account Soft Deletion.

CREATE TABLE "DeletedAccountLog" (
  "id" TEXT NOT NULL,
  "originalUserId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "cedula" TEXT,
  "historyData" JSONB NOT NULL,
  "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeletedAccountLog_pkey" PRIMARY KEY ("id")
);

-- Indices to speed up the rate limiting query (e.g. "how many times was this email or cedula deleted today?")
CREATE INDEX "DeletedAccountLog_email_deletedAt_idx" ON "DeletedAccountLog"("email", "deletedAt");
CREATE INDEX "DeletedAccountLog_cedula_deletedAt_idx" ON "DeletedAccountLog"("cedula", "deletedAt");
