import { renderFormat } from "@/lib/format";
import { LETTER_TYPES_2027, UNITS_2027, unitTemplate } from "./catalog";
import { signerUnitCode, type Signer } from "@/lib/signer";

/**
 * Worked examples of 2027 letter numbers for leaders, bureaus, institutes
 * and faculties. Shown in the in-app guide (/panduan) and exported to the
 * BAU handout, so the table people read is rendered by the same code that
 * issues real numbers. Sequence numbers are illustrations only.
 */
export interface ExampleSpec {
  group: string;
  /** Who signs, in words. */
  signer: string;
  /** Aturan titik: suffix on the unit code when a leader signs (111.0). */
  signedBy?: Signer;
  situation: string;
  unitCode: string;
  typeCode: string;
  sequence: number;
  /** Sisipan (late/backdated) number written by hand, e.g. "11.2". */
  insert?: string;
  note: string;
}

export interface ExampleRow extends ExampleSpec {
  unitName: string;
  typeName: string;
  number: string;
}

export const EXAMPLE_GROUPS = [
  "Pimpinan dan Yayasan",
  "Biro",
  "Lembaga",
  "Fakultas",
  "Program studi dan UPM",
  "Unit pelaksana",
  "Nomor sisipan",
] as const;

const g = EXAMPLE_GROUPS;

export const EXAMPLE_SPECS: ExampleSpec[] = [
  // Pimpinan dan Yayasan
  { group: g[0], signer: "Rektor", situation: "Surat ke Pemkot atau instansi luar, disiapkan BAU", unitCode: "111", signedBy: "REKTOR", typeCode: "EKS", sequence: 5, note: "Kode unit penyiap (111 = BAU), .0 = ditandatangani Rektor." },
  { group: g[0], signer: "Rektor", situation: "SK pengangkatan pejabat atau dosen", unitCode: "UNIGA", typeCode: "SK", sequence: 14, note: "SK Rektor, termasuk pedoman dan SOP yang ditetapkan." },
  { group: g[0], signer: "Rektor", situation: "Peraturan atau edaran untuk seluruh kampus", unitCode: "UNIGA", typeCode: "SE", sequence: 2, note: "Peraturan Rektor dan pengumuman masuk SE." },
  { group: g[0], signer: "Rektor", situation: "Undangan rapat pimpinan, disiapkan BAU", unitCode: "111", signedBy: "REKTOR", typeCode: "INT", sequence: 12, note: "Surat internal tidak boleh UNIGA saja: wajib kode unit penyiap." },
  { group: g[0], signer: "Rektor", situation: "Undangan narasumber seminar, disiapkan BP3M", unitCode: "122", signedBy: "REKTOR", typeCode: "EKS", sequence: 6, note: "122 = BP3M, .0 = Rektor." },
  { group: g[0], signer: "Wakil Rektor I", situation: "Surat ke LLDIKTI soal data mahasiswa, disiapkan BAAK", unitCode: "112", signedBy: "WR1", typeCode: "EKS", sequence: 8, note: ".1 = ditandatangani Wakil Rektor I." },
  { group: g[0], signer: "Wakil Rektor II", situation: "Surat ke bank soal gaji, disiapkan BAU", unitCode: "111", signedBy: "WR2", typeCode: "EKS", sequence: 3, note: ".2 = ditandatangani Wakil Rektor II." },
  { group: g[0], signer: "Rektor", situation: "Nota kesepahaman dengan perguruan tinggi lain", unitCode: "UNIGA", typeCode: "MOU-TD", sequence: 3, note: "TD = tridharma (pendidikan, penelitian, pengabdian)." },
  { group: g[0], signer: "Rektor", situation: "Perjanjian kelas kerja sama dengan instansi", unitCode: "UNIGA", typeCode: "PKS-KK", sequence: 1, note: "KK = kelas kerja sama (kelas karyawan, instansi)." },
  { group: g[0], signer: "Rektor", situation: "Kontrak dengan vendor atau mitra usaha", unitCode: "UNIGA", typeCode: "PKS-MT", sequence: 4, note: "MT = mitra dan vendor (pengadaan, sewa, tower)." },
  { group: g[0], signer: "Wakil Rektor I", situation: "Surat Tugas yang ditandatangani WR I sendiri", unitCode: "101", typeCode: "ST", sequence: 3, note: "101 = Wakil Rektor I, diikuti UNIGA." },
  { group: g[0], signer: "Wakil Rektor I", situation: "Nota WR I ke BAU", unitCode: "101", typeCode: "INT", sequence: 2, note: "" },
  { group: g[0], signer: "Wakil Rektor II", situation: "Surat Tugas yang ditandatangani WR II sendiri", unitCode: "102", typeCode: "ST", sequence: 6, note: "102 = Wakil Rektor II." },
  { group: g[0], signer: "Ketua Yayasan", situation: "SK Yayasan", unitCode: "YAS", typeCode: "SK", sequence: 17, note: "Yayasan cukup YAS, tanpa UNIGA." },
  { group: g[0], signer: "Ketua Yayasan", situation: "Surat Yayasan ke pihak luar", unitCode: "YAS", typeCode: "EKS", sequence: 9, note: "" },

  // Biro
  { group: g[1], signer: "Kepala BAU", situation: "Undangan atau pemberitahuan internal", unitCode: "111", typeCode: "INT", sequence: 7, note: "111 = BAU, untuk surat atas jabatan Kepala BAU sendiri." },
  { group: g[1], signer: "Kepala BAU", situation: "Surat ke vendor atau instansi luar", unitCode: "111", typeCode: "EKS", sequence: 4, note: "" },
  { group: g[1], signer: "Kepala BAU", situation: "Berita acara serah terima barang", unitCode: "111", typeCode: "BA", sequence: 2, note: "" },
  { group: g[1], signer: "Kepala BAU", situation: "Surat keterangan bekerja untuk pegawai", unitCode: "111", typeCode: "SKT", sequence: 21, note: "" },
  { group: g[1], signer: "Kepala BAAK", situation: "Surat keterangan aktif kuliah", unitCode: "112", typeCode: "SKT", sequence: 56, note: "112 = BAAK." },
  { group: g[1], signer: "Kepala BAAK", situation: "Pemberitahuan jadwal ujian ke fakultas", unitCode: "112", typeCode: "INT", sequence: 9, note: "" },
  { group: g[1], signer: "Kepala BAAK", situation: "Surat ke LLDIKTI soal data mahasiswa", unitCode: "112", typeCode: "EKS", sequence: 3, note: "" },

  // Lembaga
  { group: g[2], signer: "Ketua LPPM", situation: "Surat Tugas penelitian dosen", unitCode: "121", typeCode: "ST", sequence: 15, note: "121 = LPPM, termasuk urusan publikasi." },
  { group: g[2], signer: "Ketua LPPM", situation: "Permohonan izin penelitian ke instansi", unitCode: "121", typeCode: "EKS", sequence: 6, note: "" },
  { group: g[2], signer: "Ketua LPPM", situation: "Surat keterangan telah melaksanakan pengabdian", unitCode: "121", typeCode: "SKT", sequence: 11, note: "" },
  { group: g[2], signer: "Kepala BP3M", situation: "Surat Tugas auditor mutu internal (AMI)", unitCode: "122", typeCode: "ST", sequence: 4, note: "122 = BP3M." },
  { group: g[2], signer: "Kepala BP3M", situation: "Berita acara hasil audit", unitCode: "122", typeCode: "BA", sequence: 2, note: "" },

  // Fakultas
  { group: g[3], signer: "Dekan FEB", situation: "Surat Tugas dosen", unitCode: "FEB", typeCode: "ST", sequence: 127, note: "Fakultas tetap huruf, diikuti UNIGA." },
  { group: g[3], signer: "Dekan FEB", situation: "SK panitia tingkat fakultas", unitCode: "FEB", typeCode: "SK", sequence: 20, note: "Tidak menyangkut satu prodi, jadi tanpa kode prodi." },
  { group: g[3], signer: "Dekan FEB", situation: "Surat keterangan untuk mahasiswa", unitCode: "FEB", typeCode: "SKT", sequence: 126, note: "" },
  { group: g[3], signer: "Dekan FEB", situation: "Perjanjian kerja sama (MoA) dengan perusahaan", unitCode: "FEB", typeCode: "PKS-TD", sequence: 2, note: "PKS boleh ditandatangani Dekan; MOU tetap Rektor." },
  { group: g[3], signer: "Dekan FTI", situation: "Surat ke industri untuk kunjungan", unitCode: "FTI", typeCode: "EKS", sequence: 10, note: "" },
  { group: g[3], signer: "Dekan FISB", situation: "Undangan rapat dosen", unitCode: "FISB", typeCode: "INT", sequence: 5, note: "" },
  { group: g[3], signer: "Direktur Pascasarjana", situation: "Surat Tugas pembimbing tesis", unitCode: "PPS", typeCode: "ST", sequence: 33, note: "" },

  // Program studi dan UPM
  { group: g[4], signer: "Dekan FEB", situation: "SK Mengajar dosen Akuntansi", unitCode: "011", typeCode: "SK", sequence: 11, note: "Menyangkut satu prodi: kode prodi sesudah nomor urut." },
  { group: g[4], signer: "Kaprodi Manajemen", situation: "Surat keterangan untuk mahasiswa prodi", unitCode: "012", typeCode: "SKT", sequence: 8, note: "Ditandatangani Kaprodi: memakai kode prodi." },
  { group: g[4], signer: "Ketua UPM FEB", situation: "Surat Tugas tim monev perkuliahan", unitCode: "019", typeCode: "ST", sequence: 4, note: "UPM fakultas memakai x9 (019, 029, 039, 049)." },
  { group: g[4], signer: "Kaprodi Sistem Informasi", situation: "Undangan rapat prodi", unitCode: "021", typeCode: "INT", sequence: 3, note: "" },
  { group: g[4], signer: "Dekan FISB", situation: "SK pembimbing skripsi Ilmu Komunikasi", unitCode: "033", typeCode: "SK", sequence: 7, note: "" },
  { group: g[4], signer: "Kaprodi Magister Manajemen", situation: "Surat keterangan mahasiswa", unitCode: "042", typeCode: "SKT", sequence: 12, note: "" },

  // Unit pelaksana
  { group: g[5], signer: "Kepala PTI", situation: "Surat Tugas tim jaringan", unitCode: "207", typeCode: "ST", sequence: 2, note: "Unit pelaksana 201–210. Unit baru diberi nomor berikutnya (211, 212, …)." },
  { group: g[5], signer: "Kepala Perpustakaan", situation: "Surat keterangan bebas pustaka", unitCode: "205", typeCode: "SKT", sequence: 140, note: "" },

  // Nomor sisipan
  { group: g[6], signer: "Rektor", situation: "SK yang terlambat dicatat, disisipkan setelah SK nomor 36", unitCode: "UNIGA", typeCode: "SK", sequence: 0, insert: "36.1", note: "Titik pada nomor urut = sisipan (titik pada kode unit = penanda tangan). Alasan wajib diisi." },
  { group: g[6], signer: "Dekan FEB", situation: "Sisipan SK Mengajar Akuntansi setelah nomor 11", unitCode: "011", typeCode: "SK", sequence: 0, insert: "11.2", note: "" },
];

const INSERT_MARK = 987654321;

/** Renders every example with `template` (the Rektor's / policy template). */
export function buildExamples(template: string, year: number, month = 1): ExampleRow[] {
  return EXAMPLE_SPECS.map((spec) => {
    const unit = UNITS_2027.find((u) => u.code === spec.unitCode);
    const type = LETTER_TYPES_2027.find((t) => t.code === spec.typeCode);
    if (!unit || !type) throw new Error(`Unknown example code ${spec.unitCode}/${spec.typeCode}`);
    const sequence = spec.insert ? INSERT_MARK : spec.sequence;
    let number = renderFormat(unitTemplate(template, unit.layout), {
      sequence,
      unitCode: signerUnitCode(unit.code, spec.signedBy),
      letterTypeCode: type.code,
      month,
      year,
    });
    if (spec.insert) number = number.replace(String(INSERT_MARK), spec.insert);
    return { ...spec, unitName: unit.name, typeName: type.name, number };
  });
}
