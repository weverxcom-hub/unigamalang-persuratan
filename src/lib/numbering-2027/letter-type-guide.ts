import { renderFormat } from "@/lib/format";
import { signerUnitCode, type Signer } from "@/lib/signer";
import { LETTER_TYPES_2027, UNITS_2027, unitTemplate } from "./catalog";

/**
 * Plain-language guide to each 2027 letter type: what it is, when to use it,
 * what to use instead, and worked examples. Shown in the in-app guide and
 * exported to the BAU handout, so the example numbers are rendered by the
 * same code that issues real numbers. Sequence numbers are illustrations.
 */
export interface TypeExampleSpec {
  /** The letter, as people would describe it. */
  letter: string;
  signer: string;
  /** The unit that prepares the letter (aturan titik: 111 = BAU). */
  unitCode: string;
  sequence: number;
  /** A leader above the unit's head signs: printed as 111.0 / .1 / .2. */
  signedBy?: Signer;
}

export interface TypeGuideSpec {
  code: string;
  /** One-sentence definition. */
  what: string;
  /** Typical contents and form. */
  form: string;
  useFor: string[];
  /** Common mix-ups: [situation, code to use instead]. */
  notFor: [string, string][];
  signers: string;
  oldCodes?: string;
  note?: string;
  examples: TypeExampleSpec[];
}

export interface TypeGuide extends Omit<TypeGuideSpec, "examples"> {
  name: string;
  examples: (TypeExampleSpec & { unitName: string; number: string })[];
}

const ex = (
  letter: string,
  signer: string,
  unitCode: string,
  sequence: number,
  signedBy?: Signer
): TypeExampleSpec => ({
  letter,
  signer,
  unitCode,
  sequence,
  ...(signedBy ? { signedBy } : {}),
});

export const TYPE_GUIDE_SPECS: TypeGuideSpec[] = [
  {
    code: "SK",
    what: "Naskah yang berisi penetapan atau keputusan pejabat. Isinya mengikat dan berlaku sampai dicabut atau masa berlakunya habis.",
    form: "Bagian Menimbang, Mengingat, Memutuskan, dan Menetapkan. Sering disertai lampiran berisi daftar nama atau isi pedoman.",
    useFor: [
      "Mengangkat atau memberhentikan pejabat, dosen, dan tenaga kependidikan",
      "Membentuk panitia atau tim kerja",
      "SK Mengajar, SK Pembimbing, dan SK Penguji",
      "Menetapkan pedoman, SOP, kalender akademik, dan besaran biaya",
      "Menetapkan kelulusan atau yudisium",
    ],
    notFor: [
      ["Menugaskan orang untuk satu kegiatan tertentu (seminar, pelatihan, perjalanan dinas)", "ST"],
      ["Memberi tahu atau memberi petunjuk kepada banyak pihak", "SE"],
    ],
    signers: "Rektor, Dekan, Kepala unit sesuai kewenangannya, dan Ketua Yayasan (YAS).",
    oldCodes: "SOP",
    examples: [
      ex("SK pengangkatan Ketua Program Studi", "Rektor", "UNIGA", 36),
      ex("SK penetapan kalender akademik 2026/2027", "Rektor", "UNIGA", 37),
      ex("SK pengesahan SOP pelayanan surat", "Rektor", "UNIGA", 38),
      ex("SK pengangkatan dosen tetap yayasan", "Ketua Yayasan", "YAS", 17),
      ex("SK panitia seminar nasional tingkat fakultas", "Dekan FEB", "FEB", 20),
      ex("SK Mengajar dosen Program Studi Akuntansi", "Dekan FEB", "011", 11),
      ex("SK pembimbing skripsi Ilmu Komunikasi", "Dekan FISB", "033", 4),
    ],
  },
  {
    code: "SE",
    what: "Pemberitahuan resmi berisi penjelasan, petunjuk, atau ketentuan yang ditujukan kepada banyak pihak sekaligus.",
    form: "Ditujukan kepada kelompok (seluruh unit, dosen, tenaga kependidikan, atau mahasiswa). Menyebut hal yang diedarkan, dasar, dan isi ketentuan.",
    useFor: [
      "Edaran hari libur, cuti bersama, atau jam kerja",
      "Petunjuk pelaksanaan ujian, registrasi, atau pembayaran",
      "Pengumuman resmi (pendaftaran wisuda, beasiswa, seleksi)",
      "Peraturan Rektor (keputusan rapat 9 Desember 2026)",
    ],
    notFor: [
      ["Surat ke satu atau beberapa unit tertentu", "INT"],
      ["Penetapan yang mengikat orang tertentu (pengangkatan, panitia)", "SK"],
    ],
    signers: "Rektor, Kepala Biro, Dekan, atau Kaprodi untuk lingkupnya masing-masing.",
    oldCodes: "PER (Peraturan Rektor), PGM / Peng (Pengumuman), SEd, EDAR",
    note: "Peraturan yang berisi kewajiban atau sanksi lazimnya ditetapkan dengan SK. Rapat 9 Desember memasukkannya ke SE; pastikan pimpinan setuju sebelum aturan ditandatangani.",
    examples: [
      ex("Edaran hari libur dan cuti bersama akhir tahun", "Rektor", "UNIGA", 3),
      ex("Pengumuman pendaftaran wisuda periode I", "Rektor", "UNIGA", 4),
      ex("Peraturan Rektor tentang tata tertib mahasiswa", "Rektor", "UNIGA", 5),
      ex("Edaran jadwal pengisian KRS semester genap", "Kepala BAAK", "112", 2),
      ex("Edaran ketentuan ujian akhir semester", "Dekan FTI", "FTI", 6),
      ex("Pengumuman jadwal seminar proposal", "Kaprodi Ilmu Komunikasi", "033", 1),
    ],
  },
  {
    code: "ST",
    what: "Perintah tertulis dari pejabat kepada seseorang atau tim untuk melaksanakan tugas tertentu dalam waktu tertentu.",
    form: "Menyebut nama yang ditugaskan, tugasnya, tempat, dan waktu. Sering menjadi dasar perjalanan dinas, izin kegiatan, atau angka kredit dosen.",
    useFor: [
      "Dosen menjadi narasumber, pemakalah, atau juri",
      "Mengikuti pelatihan, rapat, atau workshop di luar kampus",
      "Melaksanakan penelitian atau pengabdian kepada masyarakat",
      "Menjadi auditor mutu internal (AMI)",
      "Mendampingi mahasiswa lomba atau kegiatan",
      "Perjalanan dinas",
    ],
    notFor: [
      ["Panitia atau tim yang bekerja dalam jangka waktu panjang", "SK"],
      ["Memberi wewenang bertindak atas nama pejabat (menandatangani, mengambil dokumen)", "SKU"],
    ],
    signers: "Pejabat yang menugaskan: Rektor, Wakil Rektor, Dekan, Kepala Lembaga, Kaprodi.",
    examples: [
      ex("Delegasi universitas ke rapat koordinasi kementerian, disiapkan BAU", "Rektor", "111", 8, "REKTOR"),
      ex("Dosen mengikuti pelatihan penulisan artikel", "Wakil Rektor I", "101", 3),
      ex("Dosen menjadi narasumber seminar di kampus lain", "Dekan FEB", "FEB", 127),
      ex("Tim peneliti melaksanakan penelitian hibah", "Ketua LPPM", "121", 15),
      ex("Auditor mutu internal (AMI)", "Kepala BP3M", "122", 4),
      ex("Dosen mendampingi mahasiswa lomba bisnis", "Kaprodi Manajemen", "012", 4),
    ],
  },
  {
    code: "SKU",
    what: "Surat yang melimpahkan wewenang dari pemberi kuasa kepada penerima kuasa untuk melakukan tindakan tertentu atas nama pemberi kuasa.",
    form: "Menyebut identitas pemberi dan penerima kuasa, tindakan yang dikuasakan, dan batas waktunya. Ditandatangani kedua pihak.",
    useFor: [
      "Mewakili Rektor atau Yayasan di notaris, pengadilan, atau instansi",
      "Mengambil dokumen, SK, atau berkas di instansi lain",
      "Mengurus perizinan, pajak, bank, atau BPJS atas nama lembaga",
      "Menandatangani dokumen tertentu atas nama pejabat",
    ],
    notFor: [["Menugaskan orang hadir atau mengikuti kegiatan tanpa bertindak atas nama pejabat", "ST"]],
    signers: "Pejabat pemberi kuasa (Rektor, Ketua Yayasan, Kepala Biro, Dekan) bersama penerima kuasa.",
    examples: [
      ex("Kuasa kepada Kepala BAU mengurus perubahan izin di LLDIKTI", "Rektor", "111", 2, "REKTOR"),
      ex("Kuasa kepada kuasa hukum dalam perkara perdata", "Rektor", "111", 3, "REKTOR"),
      ex("Kuasa kepada staf mengurus akta di notaris", "Ketua Yayasan", "YAS", 1),
      ex("Kuasa kepada staf mengambil berkas di bank", "Kepala BAU", "111", 1),
      ex("Kuasa kepada staf mengambil SK di LLDIKTI", "Dekan FEB", "FEB", 2),
    ],
  },
  {
    code: "SKT",
    what: "Surat yang menerangkan fakta atau keadaan tentang seseorang atau sesuatu, dibuat oleh pejabat yang mengetahui dan berwenang.",
    form: "Diawali kalimat \"Yang bertanda tangan di bawah ini menerangkan bahwa …\", diikuti identitas orang yang diterangkan dan keadaannya.",
    useFor: [
      "Keterangan masih aktif kuliah",
      "Keterangan bekerja atau pernah bekerja",
      "Keterangan bebas pustaka",
      "Keterangan lulus sebelum ijazah terbit",
      "Keterangan telah melaksanakan penelitian, pengabdian, atau magang",
    ],
    notFor: [
      ["Pernyataan atau kesanggupan dari penanda tangan sendiri", "SP"],
      ["Surat rekomendasi yang ditujukan ke pihak luar (beasiswa, lamaran)", "EKS"],
    ],
    signers: "Pejabat yang memegang datanya: Kepala BAAK (mahasiswa), Kepala BAU (pegawai), Kepala Perpustakaan, Dekan, Kaprodi, Ketua LPPM.",
    oldCodes: "SKet",
    examples: [
      ex("Keterangan aktif kuliah untuk tunjangan orang tua", "Kepala BAAK", "112", 56),
      ex("Keterangan bekerja untuk pegawai", "Kepala BAU", "111", 21),
      ex("Keterangan bebas pustaka", "Kepala Perpustakaan", "205", 40),
      ex("Keterangan lulus sebelum ijazah terbit", "Dekan FEB", "FEB", 126),
      ex("Keterangan telah melaksanakan pengabdian", "Ketua LPPM", "121", 11),
      ex("Keterangan selesai magang mahasiswa Akuntansi", "Kaprodi Akuntansi", "011", 9),
    ],
  },
  {
    code: "SP",
    what: "Surat yang memuat pernyataan atau kesanggupan dari penanda tangan sendiri atas nama jabatannya; ia bertanggung jawab atas kebenaran isinya.",
    form: "Diawali \"Yang bertanda tangan di bawah ini menyatakan bahwa …\". Sering diminta sebagai syarat hibah, akreditasi, atau kerja sama.",
    useFor: [
      "Kesanggupan menyediakan dana pendamping hibah",
      "Pernyataan keabsahan data dan dokumen akreditasi",
      "Surat pernyataan tanggung jawab mutlak (SPTJM) penggunaan dana",
      "Kesediaan menjadi tuan rumah atau mitra kegiatan",
    ],
    notFor: [
      ["Menerangkan keadaan orang lain (aktif kuliah, bekerja)", "SKT"],
      ["Surat pengantar dokumen (dulu memakai SP)", "EKS"],
    ],
    signers: "Rektor, Ketua LPPM, Dekan, atau Kaprodi yang bertanggung jawab atas isinya.",
    oldCodes: "SPn",
    note: "Mulai 2027 SP hanya untuk Surat Pernyataan. Pernyataan pribadi mahasiswa atau pegawai yang ditandatangani dirinya sendiri bukan naskah dinas dan tidak diberi nomor.",
    examples: [
      ex("Kesanggupan dana pendamping hibah kementerian, disiapkan LPPM", "Rektor", "121", 4, "REKTOR"),
      ex("Pernyataan keabsahan data akreditasi institusi, disiapkan BP3M", "Rektor", "122", 5, "REKTOR"),
      ex("SPTJM penggunaan dana hibah penelitian", "Ketua LPPM", "121", 2),
      ex("Kesediaan menjadi tuan rumah kompetisi regional", "Dekan FTI", "FTI", 1),
      ex("Pernyataan keabsahan dokumen akreditasi prodi", "Kaprodi Ilmu Komunikasi", "033", 1),
    ],
  },
  {
    code: "SPG",
    what: "Teguran tertulis resmi kepada seseorang atau pihak yang melanggar aturan, lalai, atau tidak memenuhi kewajiban, disertai peringatan akibatnya bila tidak diperbaiki.",
    form: "Menyebut siapa yang diperingatkan, pelanggaran atau kelalaiannya, dasar aturannya, tingkat peringatan (I, II, atau III), batas waktu perbaikan, dan akibat bila tidak diperbaiki.",
    useFor: [
      "Peringatan kepada pegawai (dosen atau tenaga kependidikan) yang tidak memenuhi kewajiban atau tata tertib",
      "Peringatan kepada mahasiswa yang melanggar tata tertib atau mendekati batas masa studi",
      "Peringatan kepada vendor atau mitra yang terlambat atau tidak memenuhi kontrak",
      "Peringatan I, II, dan III: tingkatnya ditulis di perihal, kodenya tetap SPG",
    ],
    notFor: [
      ["Menjatuhkan sanksi atau memberhentikan (skorsing, pemberhentian, pemutusan kontrak)", "SK"],
      ["Pengingat biasa tanpa unsur teguran (jadwal, tagihan, batas pengumpulan)", "INT"],
      ["Pernyataan atau kesanggupan dari penanda tangan sendiri", "SP"],
    ],
    signers: "Pejabat yang berwenang atas orang yang diperingatkan: Rektor atau Wakil Rektor II (pegawai), Dekan atau Kaprodi (mahasiswa), Kepala BAU (vendor dan pekerjaan umum).",
    note: "SP sudah dipakai untuk Surat Pernyataan dan SPR dulu berarti Surat Perintah, jadi Surat Peringatan memakai SPG (ditetapkan 12 Desember 2026). Tingkat peringatan (I, II, III) ditulis di isi surat, tidak dibuat kode tersendiri, supaya nomor urutnya tetap satu buku.",
    examples: [
      ex("Peringatan II kepada dosen yang belum memenuhi laporan BKD, disiapkan BAU", "Rektor", "111", 2, "REKTOR"),
      ex("Peringatan I kepada pegawai yang tidak masuk tanpa keterangan", "Wakil Rektor II", "102", 1),
      ex("Peringatan kepada vendor atas keterlambatan pekerjaan", "Kepala BAU", "111", 1),
      ex("Peringatan kepada mahasiswa yang melanggar tata tertib ujian", "Dekan FISB", "FISB", 3),
      ex("Peringatan masa studi hampir habis", "Kaprodi Teknik Mesin", "023", 2),
    ],
  },
  {
    code: "EKS",
    what: "Surat dinas biasa yang ditujukan kepada pihak di luar UNIGA.",
    form: "Berbentuk surat resmi dengan Yth. penerima di luar kampus: kementerian, LLDIKTI, pemerintah daerah, perusahaan, perguruan tinggi lain, sekolah, atau orang tua mahasiswa.",
    useFor: [
      "Permohonan (izin, narasumber, data, bantuan dana)",
      "Pengantar dokumen ke instansi",
      "Undangan untuk tamu dari luar kampus",
      "Pemberitahuan atau balasan kepada instansi",
      "Permohonan izin penelitian, observasi, atau magang mahasiswa",
      "Surat rekomendasi dan ucapan terima kasih",
    ],
    notFor: [["Semua penerima berada di dalam UNIGA", "INT"]],
    signers: "Rektor (surat universitas, diterbitkan BAU), Kepala Biro, Kepala Lembaga atau Unit, Dekan, Kaprodi.",
    oldCodes: "Eks, Ekt, SD, UMUM, Surat Pengantar, SP lama (Pengantar), surat /UNIGA/ tanpa kode",
    note: "Pegangan praktis: bila ada satu saja penerima dari luar UNIGA, pakai EKS.",
    examples: [
      ex("Laporan ke LLDIKTI Wilayah VII, disiapkan BAAK", "Rektor", "112", 5, "REKTOR"),
      ex("Undangan wisuda untuk Wali Kota Malang, disiapkan BAAK", "Rektor", "112", 9, "REKTOR"),
      ex("Permintaan penawaran harga ke vendor", "Kepala BAU", "111", 4),
      ex("Pelaporan data mahasiswa ke LLDIKTI", "Kepala BAAK", "112", 3),
      ex("Permohonan izin penelitian ke instansi", "Ketua LPPM", "121", 6),
      ex("Pengantar mahasiswa magang ke perusahaan", "Dekan FEB", "FEB", 45),
      ex("Permohonan izin observasi ke sekolah", "Kaprodi Psikologi", "032", 7),
      ex("Undangan peliputan untuk media", "Kepala Humas", "210", 3),
    ],
  },
  {
    code: "INT",
    what: "Surat dinas biasa antarpejabat atau antarunit di dalam UNIGA. Menggantikan nota dinas dan memo.",
    form: "Ditujukan kepada pejabat atau unit tertentu di lingkungan UNIGA. Singkat, berisi hal, isi, dan permintaan tindak lanjut.",
    useFor: [
      "Undangan rapat internal",
      "Pemberitahuan kepada unit tertentu",
      "Permintaan data atau dokumen antarunit",
      "Nota dinas pejabat kepada atasan atau bawahan",
      "Pengantar laporan kepada Rektor (laporannya sendiri tidak diberi nomor)",
      "Permohonan perbaikan sarana atau layanan kepada BAU atau PTI",
    ],
    notFor: [
      ["Ketentuan atau petunjuk untuk seluruh sivitas", "SE"],
      ["Ada penerima dari luar UNIGA", "EKS"],
    ],
    signers: "Semua pejabat untuk lingkupnya.",
    oldCodes: "Int, ND, Memo, undangan internal",
    note: "Memo dinas juga memakai INT; tidak ada kode memo tersendiri (ditetapkan 12 Desember 2026).",
    examples: [
      ex("Undangan rapat pimpinan, disiapkan BAU", "Rektor", "111", 12, "REKTOR"),
      ex("Nota kepada BAU tentang kebutuhan ruang ujian", "Wakil Rektor I", "101", 2),
      ex("Undangan rapat koordinasi tenaga kependidikan", "Kepala BAU", "111", 7),
      ex("Pemberitahuan jadwal ujian kepada fakultas", "Kepala BAAK", "112", 9),
      ex("Permohonan perbaikan laboratorium kepada BAU", "Dekan FTI", "FTI", 14),
      ex("Pemberitahuan pemeliharaan server kepada semua unit", "Kepala PTI", "207", 5),
      ex("Pengantar rekap nilai kepada BAAK", "Kaprodi Sistem Informasi", "021", 3),
    ],
  },
  {
    code: "BA",
    what: "Catatan resmi bahwa suatu kejadian atau kegiatan telah berlangsung, ditandatangani para pihak atau saksi.",
    form: "Menyebut hari, tanggal, tempat, para pihak, dan apa yang terjadi. Ditutup tanda tangan pihak yang terlibat.",
    useFor: [
      "Serah terima barang, jabatan, atau dokumen",
      "Hasil audit mutu internal",
      "Pelaksanaan ujian (skripsi, ujian akhir)",
      "Pemusnahan arsip",
      "Hasil verifikasi atau pemeriksaan",
    ],
    notFor: [["Notula rapat dan laporan kegiatan", "tidak diberi nomor"]],
    signers: "Pejabat dan para pihak yang hadir.",
    examples: [
      ex("Serah terima jabatan Ketua Program Studi, disiapkan BAU", "Rektor", "111", 2, "REKTOR"),
      ex("Serah terima barang inventaris", "Kepala BAU", "111", 2),
      ex("Pemusnahan arsip inaktif", "Kepala BAU", "111", 3),
      ex("Hasil audit mutu internal", "Kepala BP3M", "122", 2),
      ex("Pelaksanaan ujian akhir semester", "Dekan FISB", "FISB", 5),
      ex("Pelaksanaan ujian skripsi Akuntansi", "Kaprodi Akuntansi", "011", 30),
    ],
  },
  {
    code: "MOU-TD",
    what: "Nota kesepahaman (payung) kerja sama tridharma: pendidikan, penelitian, dan pengabdian.",
    form: "Berisi maksud kerja sama, ruang lingkup, dan masa berlaku. Rinciannya dituangkan kemudian dalam PKS.",
    useFor: [
      "Kerja sama dengan perguruan tinggi lain",
      "Kerja sama dengan lembaga riset",
      "Kerja sama dengan pemerintah daerah",
    ],
    notFor: [
      ["Rincian pelaksanaan (kegiatan, biaya, jadwal)", "PKS-TD"],
      ["Kerja sama kelas karyawan atau instansi", "MOU-KK"],
    ],
    signers: "Selalu Rektor (kode unit UNIGA).",
    oldCodes: "MOU",
    note: "Nomor dari pihak mitra dicatat sebagai keterangan dan tidak menggantikan nomor UNIGA.",
    examples: [
      ex("Nota kesepahaman dengan perguruan tinggi negeri", "Rektor", "UNIGA", 5),
      ex("Nota kesepahaman dengan Pemerintah Kota Malang", "Rektor", "UNIGA", 6),
      ex("Nota kesepahaman dengan lembaga riset nasional", "Rektor", "UNIGA", 7),
    ],
  },
  {
    code: "MOU-KK",
    what: "Nota kesepahaman (payung) penyelenggaraan kelas kerja sama, misalnya kelas karyawan atau tugas belajar pegawai instansi.",
    form: "Berisi maksud penyelenggaraan kelas, ruang lingkup, dan masa berlaku.",
    useFor: ["Kelas karyawan bersama perusahaan", "Tugas belajar pegawai pemerintah daerah atau instansi"],
    notFor: [["Rincian biaya, jumlah mahasiswa, dan jadwal kelas", "PKS-KK"]],
    signers: "Selalu Rektor (kode unit UNIGA).",
    examples: [
      ex("Nota kesepahaman kelas karyawan dengan perusahaan", "Rektor", "UNIGA", 1),
      ex("Nota kesepahaman tugas belajar pegawai pemerintah kabupaten", "Rektor", "UNIGA", 2),
    ],
  },
  {
    code: "PKS-TD",
    what: "Perjanjian pelaksanaan kerja sama tridharma di bawah sebuah MOU, termasuk MoA dan implementation arrangement (IA).",
    form: "Berisi hak dan kewajiban, kegiatan, pembiayaan, jangka waktu, dan penanggung jawab.",
    useFor: [
      "Pertukaran dosen atau mahasiswa",
      "Penelitian atau pengabdian bersama",
      "Magang dan program MBKM",
      "IA tingkat program studi",
    ],
    notFor: [
      ["Payung kerja sama tingkat universitas", "MOU-TD"],
      ["Kontrak pengadaan atau sewa dengan vendor", "PKS-MT"],
    ],
    signers: "Rektor, Wakil Rektor, atau Dekan. IA satu program studi ditandatangani Dekan dengan kode prodi.",
    oldCodes: "PKS",
    examples: [
      ex("Perjanjian penelitian bersama dengan perguruan tinggi mitra", "Rektor", "UNIGA", 3),
      ex("Perjanjian magang mahasiswa dengan perusahaan mitra", "Dekan FEB", "FEB", 2),
      ex("Implementation arrangement pertukaran dosen Ilmu Komunikasi", "Dekan FISB", "033", 1),
    ],
  },
  {
    code: "PKS-KK",
    what: "Perjanjian pelaksanaan kelas kerja sama di bawah MOU-KK.",
    form: "Berisi jumlah peserta, biaya, jadwal, tempat, dan kewajiban para pihak.",
    useFor: ["Pelaksanaan kelas karyawan", "Pelaksanaan kelas tugas belajar instansi"],
    notFor: [["Payung kerja samanya", "MOU-KK"]],
    signers: "Rektor, Wakil Rektor, atau Dekan/Direktur yang menyelenggarakan kelas.",
    examples: [
      ex("Pelaksanaan kelas karyawan angkatan 2027", "Rektor", "UNIGA", 1),
      ex("Pelaksanaan kelas Magister Manajemen untuk pegawai instansi", "Direktur Pascasarjana", "PPS", 1),
    ],
  },
  {
    code: "PKS-MT",
    what: "Perjanjian dengan mitra usaha atau vendor yang bukan kerja sama tridharma.",
    form: "Kontrak berisi objek perjanjian, nilai, jangka waktu, serta hak dan kewajiban.",
    useFor: [
      "Pengadaan barang atau jasa",
      "Sewa lahan (misalnya menara telekomunikasi) atau kantin",
      "Layanan internet, kebersihan, atau keamanan",
    ],
    notFor: [["Kerja sama pendidikan, penelitian, atau pengabdian", "PKS-TD"]],
    signers: "Rektor, atau pejabat yang diberi kuasa.",
    note: "Kontrak dengan vendor tetap diberi nomor PKS-MT dari aplikasi, walaupun mitra sudah memberi nomornya sendiri; nomor dari mitra ditulis di perihal atau keterangan (ditetapkan 12 Desember 2026).",
    examples: [
      ex("Kontrak sewa lahan menara telekomunikasi", "Rektor", "UNIGA", 1),
      ex("Kontrak layanan internet kampus", "Rektor", "UNIGA", 2),
      ex("Kontrak jasa kebersihan gedung", "Rektor", "UNIGA", 3),
    ],
  },
];

/** Letters people name by purpose that have no code of their own. */
export const NAME_TO_CODE: [string, string, string][] = [
  ["Surat undangan", "INT bila semua yang diundang dari UNIGA; EKS bila ada tamu dari luar", "INT / EKS"],
  ["Surat pengantar", "Pengantar ke instansi luar; di dalam kampus pakai INT", "EKS"],
  ["Surat permohonan", "Ke luar kampus EKS, ke unit lain di UNIGA INT", "EKS / INT"],
  ["Surat balasan", "Ikut penerimanya: luar kampus EKS, dalam kampus INT", "EKS / INT"],
  ["Surat rekomendasi", "Ditujukan ke pemberi beasiswa, kampus lain, atau pemberi kerja", "EKS"],
  ["Surat izin penelitian / observasi / magang", "Permohonan ke instansi tempat kegiatan", "EKS"],
  ["Nota dinas, memo", "Diganti surat internal", "INT"],
  ["Surat teguran, SP1 / SP2 / SP3 pegawai", "Surat Peringatan; tingkatnya ditulis di perihal", "SPG"],
  ["Pengumuman", "Masuk Surat Edaran", "SE"],
  ["Peraturan Rektor", "Masuk Surat Edaran (keputusan 9 Des)", "SE"],
  ["Pedoman, SOP, kalender akademik", "Ditetapkan dengan Surat Keputusan", "SK"],
  ["SK panitia", "Panitia dibentuk dengan Surat Keputusan", "SK"],
  ["Surat perintah perjalanan dinas", "Dasarnya Surat Tugas", "ST"],
  ["MoA, implementation arrangement (IA)", "Perjanjian pelaksanaan tridharma", "PKS-TD"],
  ["Kontrak vendor, sewa", "Perjanjian dengan mitra atau vendor", "PKS-MT"],
  ["Notula, laporan kegiatan, telaah staf", "Tidak diberi nomor; pengantarnya ke Rektor memakai INT", "tanpa nomor"],
];

/** Questions to ask, in order; the first "ya" decides the code. */
export const CHOOSE_STEPS: [string, string][] = [
  ["Apakah ini kerja sama dengan pihak lain?", "MOU (payung, Rektor) atau PKS (pelaksanaan): TD tridharma, KK kelas kerja sama, MT vendor"],
  ["Apakah pejabat menetapkan sesuatu yang mengikat (mengangkat, membentuk panitia, mengesahkan pedoman)?", "SK"],
  ["Apakah berisi ketentuan atau pemberitahuan untuk banyak pihak sekaligus?", "SE"],
  ["Apakah memerintahkan seseorang atau tim melaksanakan tugas?", "ST"],
  ["Apakah memberi wewenang bertindak atas nama pejabat?", "SKU"],
  ["Apakah menerangkan keadaan orang atau hal lain?", "SKT"],
  ["Apakah penanda tangan sendiri menyatakan atau menyanggupi sesuatu?", "SP"],
  ["Apakah menegur atau memperingatkan seseorang atau pihak atas pelanggaran atau kelalaian?", "SPG"],
  ["Apakah mencatat kejadian yang sudah berlangsung?", "BA"],
  ["Surat biasa: ada penerima di luar UNIGA?", "Ya: EKS. Tidak: INT"],
];

export function buildTypeGuide(template: string, year: number, month = 1): TypeGuide[] {
  return TYPE_GUIDE_SPECS.map((spec) => {
    const type = LETTER_TYPES_2027.find((t) => t.code === spec.code);
    if (!type) throw new Error(`Unknown letter type ${spec.code}`);
    return {
      ...spec,
      name: type.name,
      examples: spec.examples.map((e) => {
        const unit = UNITS_2027.find((u) => u.code === e.unitCode);
        if (!unit) throw new Error(`Unknown unit ${e.unitCode}`);
        const number = renderFormat(unitTemplate(template, unit.layout), {
          sequence: e.sequence,
          unitCode: signerUnitCode(unit.code, e.signedBy),
          letterTypeCode: type.code,
          month,
          year,
        });
        return { ...e, unitName: unit.name, number };
      }),
    };
  });
}
