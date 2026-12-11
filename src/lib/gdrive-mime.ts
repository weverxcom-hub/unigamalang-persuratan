// MIME types accepted for letter proofs stored in Drive. Shared by the
// browser-direct session (/api/gdrive/init) and the server relay
// (/api/gdrive/upload).
export const PROOF_ALLOWED_MIME = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// Vercel rejects request bodies above 4.5 MB, so the relay takes at most 4 MB.
export const RELAY_MAX_BYTES = 4 * 1024 * 1024;
