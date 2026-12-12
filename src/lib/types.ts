// Application-layer types. The data model lives in Prisma (see
// prisma/schema.prisma) — these are the plain JSON shapes we send over the
// wire / render in the client (Prisma DateTime values serialised as ISO
// strings).

import type {
  Role as PrismaRole,
  Direction as PrismaDirection,
  ArchiveStatus as PrismaArchiveStatus,
  DispositionStatus as PrismaDispositionStatus,
  AuditAction as PrismaAuditAction,
  TicketStatus as PrismaTicketStatus,
} from "@prisma/client";

export type Role = PrismaRole;
export type Direction = PrismaDirection;
export type ArchiveStatus = PrismaArchiveStatus;
export type DispositionStatus = PrismaDispositionStatus;
export type AuditAction = PrismaAuditAction;
export type TicketStatus = PrismaTicketStatus;

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  unitId: string | null;
  createdAt: string;
  deletedAt?: string | null;
}

export interface Unit {
  id: string;
  code: string;
  name: string;
  formatTemplate: string;
  createdAt: string;
}

export interface LetterType {
  id: string;
  code: string;
  name: string;
  // PR-D: visibility scope.
  //   GLOBAL         → muncul di semua unit (default).
  //   UNIT_SPECIFIC  → hanya unit yang ada di `allowedUnitIds`.
  // Field optional supaya client lama yang belum tahu scope tetap kompatibel.
  scope?: "GLOBAL" | "UNIT_SPECIFIC";
  // Hanya relevan saat scope = UNIT_SPECIFIC.
  allowedUnitIds?: string[];
  createdAt: string;
}

export interface LetterTypeRequest {
  id: string;
  proposedCode: string;
  proposedName: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  unit: { id: string; code: string; name: string };
  requestedBy: { id: string; name: string; email: string };
  reviewedBy: { id: string; name: string; email: string } | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  letterTypeId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Archive {
  id: string;
  number: string;
  date: string;
  subject: string;
  recipient: string;
  externalSender: string | null;
  unitId: string;
  unitCode: string;
  letterTypeId: string;
  letterTypeCode: string;
  sequenceNumber: number;
  fileName: string | null;
  fileUrl: string | null;
  fileDataUrl: string | null; // legacy
  direction: Direction;
  status: ArchiveStatus;
  createdById: string;
  createdAt: string;
  deletedAt: string | null;
  voidReason: string | null;
  voidedAt: string | null;
  voidedById: string | null;
  overdueMarkedAt: string | null;
  isInsert: boolean;
  insertReason: string | null;
  /** Aturan titik: UNIT, REKTOR (.0), WR1 (.1), WR2 (.2). */
  signer?: "UNIT" | "REKTOR" | "WR1" | "WR2";
  /** SK/SE only: listed in the public SK search (/publik/sk). */
  isPublic?: boolean;
  /** Unit tembusan (CC). Kosong bila surat tidak ditembuskan. */
  ccUnits: { id: string; code: string; name: string; receivedAt?: string | null }[];
  /** Pengiriman: penerima luar terkirim, penerima di UNIGA diterima. */
  delivery?: { internalTotal: number; internalReceived: number; externalTotal: number; externalSent: number };
}

/** List-view projection: no heavy binary data, just a `hasProof` flag. */
export type ArchiveListItem = Omit<Archive, "fileDataUrl"> & { hasProof: boolean };

export interface Disposition {
  id: string;
  archiveId: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string | null;
  toUserName: string | null;
  toUnitId: string | null;
  toUnitName: string | null;
  instructions: string;
  dueDate: string | null;
  status: DispositionStatus;
  note: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
  completedAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  actorId: string | null;
  actorEmail: string | null;
  targetType: string;
  targetId: string | null;
  archiveId: string | null;
  metadata: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
  unitId: string | null;
  // Must match User.sessionVersion in the DB at request time. Bumped on
  // role/unit/password change so an already-issued cookie stops working
  // immediately instead of at its 7-day expiry. See getSession().
  sessionVersion: number;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  pageHint: string | null;
  screenshotUrl: string | null;
  status: TicketStatus;
  responseNote: string | null;
  createdById: string;
  createdByName: string;
  createdByEmail: string;
  unitId: string | null;
  unitCode: string | null;
  unitName: string | null;
  assignedToId: string | null;
  assignedToName: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
