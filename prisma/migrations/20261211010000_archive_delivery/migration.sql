-- Pengiriman surat: penerima di UNIGA mengonfirmasi, penerima luar dicatat pengirim.
ALTER TABLE "ArchiveCc" ADD COLUMN "receivedAt" TIMESTAMP(3);
ALTER TABLE "ArchiveCc" ADD COLUMN "receivedById" TEXT;
ALTER TABLE "ArchiveCc" ADD COLUMN "receivedByName" TEXT;
ALTER TABLE "ArchiveCc" ADD COLUMN "remindedAt" TIMESTAMP(3);
ALTER TABLE "Archive" ADD COLUMN "deliveryRemindedAt" TIMESTAMP(3);

CREATE TYPE "DeliveryMethod" AS ENUM ('FISIK', 'POS', 'EMAIL', 'WHATSAPP', 'DIAMBIL', 'LAINNYA');

CREATE TABLE "ArchiveDelivery" (
    "id" TEXT NOT NULL,
    "archiveId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "method" "DeliveryMethod",
    "sentAt" TIMESTAMP(3),
    "note" TEXT,
    "sentById" TEXT,
    "sentByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArchiveDelivery_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ArchiveDelivery_archiveId_idx" ON "ArchiveDelivery"("archiveId");
ALTER TABLE "ArchiveDelivery" ADD CONSTRAINT "ArchiveDelivery_archiveId_fkey" FOREIGN KEY ("archiveId") REFERENCES "Archive"("id") ON DELETE CASCADE ON UPDATE CASCADE;
