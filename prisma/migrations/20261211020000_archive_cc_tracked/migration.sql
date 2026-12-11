-- Tembusan recorded before delivery tracking: not tracked (no reminders, not
-- "belum diterima"). New rows default to tracked.
ALTER TABLE "ArchiveCc" ADD COLUMN "tracked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ArchiveCc" ALTER COLUMN "tracked" SET DEFAULT true;
