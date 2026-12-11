import { DEFAULT_FORMAT_TEMPLATE, renderFormat } from "@/lib/format";

/**
 * Target data for the 2027 numbering rule, as agreed with BAU on
 * 9 December 2026 (Dokumen Penomoran/Draf Aturan Penomoran UNIGA v2):
 *
 *   nomor / [kode prodi /] jenis / unit / UNIGA / bulan / tahun
 *
 *   5/EKS/UNIGA/I/2027            Rektor (and a.n. Rektor)
 *   3/ST/101/UNIGA/I/2027         Wakil Rektor I
 *   127/ST/FEB/UNIGA/I/2027       Dekan FEB
 *   11/011/SK/FEB/UNIGA/I/2027    prodi Akuntansi (FEB)
 *   17/SK/YAS/I/2027              Yayasan
 *
 * `aliases` are codes an existing database row may carry today for the same
 * thing, in order of preference; the planner renames such a row instead of
 * creating a duplicate.
 */
export interface CatalogEntry {
  code: string;
  name: string;
  aliases: string[];
  /**
   * An existing row carrying `code` only counts as this entry when its name
   * matches. Used where a code changes meaning (SP was Surat Pengantar and
   * becomes Surat Pernyataan).
   */
  nameMustMatch?: RegExp;
}

/**
 * How the unit part of a number is printed:
 *   root   the code alone           .../SK/UNIGA/...   .../SK/YAS/...
 *   unit   code + /UNIGA            .../ST/101/UNIGA/... .../ST/FEB/UNIGA/...
 *   prodi  code before the type,    11/011/SK/FEB/UNIGA/...
 *          faculty + /UNIGA after
 */
export type UnitKind = { kind: "root" } | { kind: "unit" } | { kind: "prodi"; faculty: string };

export interface UnitCatalogEntry extends CatalogEntry {
  layout: UnitKind;
}

// Base template = the Rektor's. Every other unit's template is derived from
// it by `unitTemplate`, so choosing Roman or Arabic months stays one setting.
export const TEMPLATE_2027 = "[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]";

const UNIT_TOKEN = /\[UNIT_CODE\]|\[UNIT\]/i;
const SEQUENCE_TOKEN = /\[SEQ\]|\[NO\]/i;

/** The template a unit gets when the rule is applied with `base`. */
export function unitTemplate(base: string, layout: UnitKind): string {
  if (layout.kind === "root") return base;
  if (layout.kind === "unit") return base.replace(UNIT_TOKEN, "[UNIT_CODE]/UNIGA");
  return base
    .replace(UNIT_TOKEN, `${layout.faculty}/UNIGA`)
    .replace(SEQUENCE_TOKEN, (seq) => `${seq}/[UNIT_CODE]`);
}

/**
 * Template for a unit created in the Unit menu without one. Once the 2027
 * rule is applied (policy template saved), a new unit such as unit pelaksana
 * `211` follows it (`3/ST/211/UNIGA/I/2027`); before that, the old default.
 */
export function newUnitDefaultTemplate(policyTemplate: string | null | undefined): string {
  return policyTemplate ? unitTemplate(policyTemplate, { kind: "unit" }) : DEFAULT_FORMAT_TEMPLATE;
}

const root = (code: string, name: string, aliases: string[] = []): UnitCatalogEntry => ({
  code,
  name,
  aliases,
  layout: { kind: "root" },
});
const unit = (code: string, name: string, aliases: string[] = []): UnitCatalogEntry => ({
  code,
  name,
  aliases,
  layout: { kind: "unit" },
});
// Prodi and UPM: the first-generation 2027 code (UNIGA.FEB.AK) is the alias.
const prodi = (code: string, faculty: string, name: string, oldSuffix: string): UnitCatalogEntry => ({
  code,
  name,
  aliases: [`UNIGA.${faculty}.${oldSuffix}`],
  layout: { kind: "prodi", faculty },
});

export const UNITS_2027: UnitCatalogEntry[] = [
  root("UNIGA", "Rektor"),
  root("YAS", "Yayasan Gajayana"),

  unit("101", "Wakil Rektor I", ["UNIGA.WR1", "WR1"]),
  unit("102", "Wakil Rektor II", ["UNIGA.WR2", "WR2"]),
  unit("111", "Biro Administrasi Umum (BAU)", ["UNIGA.BAU", "BAU"]),
  unit("112", "Biro Administrasi Akademik dan Kemahasiswaan (BAAK)", ["UNIGA.BAAK", "BAAK", "UNIGA.BAA", "BAA"]),
  unit("121", "Lembaga Penelitian dan Pengabdian kepada Masyarakat (LPPM)", ["UNIGA.LPPM", "LPPM"]),
  unit("122", "Badan Pengembangan Pendidikan dan Penjaminan Mutu (BP3M)", ["UNIGA.BP3M", "BP3M"]),

  // FE is the code the faculty carries today: src/lib/legacy-import.ts files
  // its legacy decrees (source label "FEB") under unit FE.
  unit("FEB", "Fakultas Ekonomi dan Bisnis", ["UNIGA.FEB", "FE"]),
  unit("FTI", "Fakultas Teknik dan Informatika", ["UNIGA.FTI"]),
  unit("FISB", "Fakultas Ilmu Sosial dan Budaya", ["UNIGA.FISB"]),
  unit("PPS", "Pascasarjana", ["UNIGA.PPS"]),

  prodi("011", "FEB", "Program Studi Akuntansi", "AK"),
  prodi("012", "FEB", "Program Studi Manajemen", "MN"),
  prodi("013", "FEB", "Program Studi Ekonomi Pembangunan", "EP"),
  prodi("019", "FEB", "UPM FEB", "UPM"),
  prodi("021", "FTI", "Program Studi Sistem Informasi", "SI"),
  prodi("022", "FTI", "Program Studi Teknik Elektro", "TE"),
  prodi("023", "FTI", "Program Studi Teknik Mesin", "TM"),
  prodi("024", "FTI", "Program Studi Teknik Industri", "TI"),
  prodi("029", "FTI", "UPM FTI", "UPM"),
  prodi("031", "FISB", "Program Studi Bahasa Inggris", "BI"),
  prodi("032", "FISB", "Program Studi Psikologi", "PSI"),
  prodi("033", "FISB", "Program Studi Ilmu Komunikasi", "IKOM"),
  prodi("039", "FISB", "UPM FISB", "UPM"),
  prodi("041", "PPS", "Program Studi Doktor Ilmu Manajemen", "DIM"),
  prodi("042", "PPS", "Program Studi Magister Manajemen", "MM"),
  prodi("043", "PPS", "Program Studi Magister Akuntansi", "MAK"),
  prodi("049", "PPS", "UPM Pascasarjana", "UPM"),

  unit("201", "Lembaga Sertifikasi Profesi (LSP)", ["UNIGA.LSP", "LSP"]),
  unit("202", "DIVMA", ["UNIGA.DIVMA", "DIVMA"]),
  unit("203", "PPSDM", ["UNIGA.PPSDM", "PPSDM"]),
  // P2KPK replaces P2K2 and the Job Placement Center, both under it.
  unit("204", "P2KPK", ["UNIGA.P2KPK", "P2KPK", "UNIGA.P2K2", "P2K2", "UNIGA.JPC", "JPC"]),
  unit("205", "Perpustakaan", ["UNIGA.PUS", "PUS"]),
  unit("206", "Kantor Kerja Sama Internasional (KKI)", ["UNIGA.KKI", "KKI"]),
  unit("207", "Pusat Teknologi Informasi (PTI)", ["UNIGA.PTI", "PTI"]),
  unit("208", "Unit Bisnis", ["UNIGA.UBIS", "UBIS"]),
  unit("209", "Tax Center", ["UNIGA.TAX", "TAX"]),
  unit("210", "Hubungan Masyarakat (HUMAS)", ["UNIGA.HUMAS", "HUMAS"]),
];

/**
 * Units dropped by the 9 December decisions. When the rule is applied, an
 * active row with one of these codes that no catalog entry claimed is
 * deactivated (Publikasi now falls under LPPM; the second of P2K2/JPC
 * merges into P2KPK).
 */
// FIK, FS, FT: pre-merger faculty codes still present in production (now FTI
// and FISB); no users or letters on them as of 11 Dec 2026.
export const RETIRED_UNIT_CODES = ["UNIGA.PUBL", "PUBL", "UNIGA.P2K2", "P2K2", "UNIGA.JPC", "JPC", "FIK", "FS", "FT"];

const type = (code: string, name: string, aliases: string[] = [], nameMustMatch?: RegExp): CatalogEntry => ({
  code,
  name,
  aliases,
  ...(nameMustMatch ? { nameMustMatch } : {}),
});

// EKS comes before SP on purpose: an old SP row (Surat Pengantar) is renamed
// to EKS first, which frees the code SP for Surat Pernyataan.
export const LETTER_TYPES_2027: CatalogEntry[] = [
  type("SK", "Surat Keputusan"),
  type("SE", "Surat Edaran", ["EDAR"]),
  type("ST", "Surat Tugas"),
  type("SKU", "Surat Kuasa"),
  type("SKT", "Surat Keterangan", ["SKET", "KET"]),
  type("EKS", "Surat Umum Keluar (Eksternal)", ["SP", "SD", "UMUM"]),
  type("INT", "Surat Umum Internal", ["ND", "MEMO"]),
  type("SP", "Surat Pernyataan", ["SPN"], /pernyataan/i),
  // Added 11 Dec 2026 at BAU's request. Not "SP" (Pernyataan) and not "SPR"
  // (retired: it meant Surat Perintah in the first-generation codes).
  type("SPG", "Surat Peringatan"),
  type("BA", "Berita Acara"),
  type("MOU-TD", "Nota Kesepahaman Tridharma", ["MOU"]),
  type("MOU-KK", "Nota Kesepahaman Kelas Kerja Sama"),
  type("PKS-TD", "Perjanjian Kerja Sama Tridharma", ["PKS"]),
  type("PKS-KK", "Perjanjian Kerja Sama Kelas Kerja Sama"),
  type("PKS-MT", "Perjanjian Kerja Sama Mitra dan Vendor"),
];

/**
 * Letter types dropped by the 9 December decisions: SOP goes into SK, PER and
 * PGM into SE, SU/ND/SD/Memo into EKS or INT, and notula, laporan and telaah
 * staf get no number. When the rule is applied, an active row with one of
 * these codes that no catalog entry claimed is deactivated. Archives keep
 * the code stored on them.
 */
export const RETIRED_LETTER_TYPE_CODES = [
  "PER",
  "SOP",
  "PGM",
  "SU",
  "UND",
  "SD",
  "UMUM",
  "ND",
  "MEMO",
  "SPR",
  "SPN",
  "SKET",
  "EDAR",
  "NTL",
  "LAP",
  "TS",
];

/**
 * Codes a letter type may carry before or after the rule is applied, 2027
 * code first. For lookups that must work in both states.
 */
export function letterTypeCodeCandidates(code: string): string[] {
  const entry = LETTER_TYPES_2027.find((t) => t.code === code);
  return entry ? [entry.code, ...entry.aliases] : [code];
}

/**
 * Codes a unit may carry before or after the rule is applied, given the code
 * it has (or had) today. For lookups that must work in both states.
 */
export function unitCodeCandidates(code: string): string[] {
  const entry = UNITS_2027.find((u) => u.aliases.includes(code));
  return entry ? [code, entry.code] : [code];
}

const EXAMPLES = [
  { sequence: 5, unitCode: "UNIGA", letterTypeCode: "EKS" },
  { sequence: 3, unitCode: "101", letterTypeCode: "ST" },
  { sequence: 127, unitCode: "FEB", letterTypeCode: "ST" },
  { sequence: 11, unitCode: "011", letterTypeCode: "SK" },
];

/** Sample numbers showing what `template` produces (month defaults to January). */
export function exampleNumbers(template: string, year: number, month = 1): string[] {
  return EXAMPLES.map((e) => {
    const layout = UNITS_2027.find((u) => u.code === e.unitCode)!.layout;
    return renderFormat(unitTemplate(template, layout), { ...e, month, year });
  });
}
