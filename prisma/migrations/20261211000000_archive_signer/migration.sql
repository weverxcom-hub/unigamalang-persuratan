-- Aturan titik penandatangan (rapat BAU 11 Des 2026).
CREATE TYPE "Signer" AS ENUM ('UNIT', 'REKTOR', 'WR1', 'WR2');
ALTER TABLE "Archive" ADD COLUMN "signer" "Signer" NOT NULL DEFAULT 'UNIT';
