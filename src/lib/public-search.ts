import { letterTypeCodeCandidates } from "@/lib/numbering-2027/catalog";

/** Letter type codes (old and new) that the public SK search lists. */
export const PUBLIC_SEARCH_TYPE_CODES: readonly string[] = [
  ...letterTypeCodeCandidates("SK"),
  ...letterTypeCodeCandidates("SE"),
];

/** True when letters of this type can be shown in /publik/sk. */
export function isPublicSearchType(code: string | null | undefined): boolean {
  return !!code && PUBLIC_SEARCH_TYPE_CODES.includes(code.toUpperCase());
}
