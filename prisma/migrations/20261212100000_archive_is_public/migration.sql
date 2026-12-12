-- Public SK/SE search becomes opt-in per letter (audit 12-12-2026).
ALTER TABLE "Archive" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;

-- Keep what was already visible before this change visible.
UPDATE "Archive" SET "isPublic" = true;
