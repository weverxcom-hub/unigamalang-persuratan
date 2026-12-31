import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Role } from "@/lib/types";
import { TEMPLATE_2027, UNITS_2027, unitTemplate } from "@/lib/numbering-2027/catalog";
import { buildExamples, EXAMPLE_GROUPS, EXAMPLE_SPECS } from "@/lib/numbering-2027/examples";
import { buildTypeGuide, CHOOSE_STEPS, NAME_TO_CODE, TYPE_GUIDE_SPECS } from "@/lib/numbering-2027/letter-type-guide";
import { PanduanHelp, PanduanToolbar, type QuickQuestion } from "./panduan-tools";

/**
 * The full user guide, shared by the public page /panduan and the in-app
 * page /dashboard/panduan. Codes and example numbers come from the 2027
 * catalog, so the guide cannot drift from the numbers the app issues.
 */
export interface PanduanProps {
  /** Signed-in role, to mark "your" section; null on the public page. */
  role: Role | null;
  /** Saved 2027 policy, once a Super Admin has applied the rule. */
  policy: { template: string; appliedAt: Date } | null;
  /** Prefix for in-app links: "/dashboard" inside the app. */
  inApp: boolean;
}

const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN_UNIT: "Admin Unit",
  USER: "Staf",
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

interface TocItem {
  id: string;
  label: string;
  desc: string;
  subs?: [string, string][];
}

const ADMIN_SUBS: [string, string][] = [
  ["admin-buat", "a. Membuat nomor surat"],
  ["admin-bukti", "b. Mengunggah bukti"],
  ["admin-setujui", "c. Menyetujui atau menolak draf staf"],
  ["sisipan", "d. Surat sisipan (nomor terlambat atau mundur)"],
  ["surat-masuk", "e. Mencatat surat masuk"],
  ["disposisi", "f. Disposisi"],
  ["batalkan", "g. Membatalkan nomor"],
  ["cari-laporan", "h. Mencari, mencetak, dan laporan"],
  ["arsip-lama", "i. Arsip Lama"],
  ["jenis-belum-ada", "j. Jenis surat yang belum tersedia"],
];

const SUPER_SUBS: [string, string][] = [
  ["sa-akun", "a. Akun pengguna"],
  ["sa-unit", "b. Unit dan unit baru"],
  ["sa-jenis", "c. Jenis surat"],
  ["sa-aturan", "d. Aturan Penomoran (penerapan 2027)"],
  ["sa-tiket", "e. Tiket, audit, dan Arsip Lama"],
];

const TOC: TocItem[] = [
  { id: "mulai", label: "Mengenal sistem", desc: "Apa itu sistem persuratan dan 4 langkah membuat surat." },
  { id: "masuk", label: "Masuk, kata sandi, dan akun", desc: "Cara masuk, lupa kata sandi, ganti kata sandi." },
  { id: "peran", label: "Peran dan hak akses", desc: "Siapa boleh melakukan apa: Staf, Admin Unit, Super Admin." },
  { id: "aturan", label: "Aturan nomor surat 2027", desc: "Rumus nomor dan aturan penulisannya." },
  {
    id: "contoh",
    label: "Contoh nomor surat",
    desc: `${EXAMPLE_SPECS.length} contoh untuk pimpinan, biro, lembaga, fakultas, dan prodi.`,
    subs: EXAMPLE_GROUPS.map((g) => [`contoh-${slug(g)}`, g]),
  },
  { id: "kode-unit", label: "Daftar kode unit", desc: "Kode setiap unit: UNIGA, 101, 111, FEB, 011, dan lainnya." },
  {
    id: "kode-jenis",
    label: "Kode jenis surat",
    desc: "Arti 15 kode (SK, ST, EKS, INT, …) dan contohnya.",
    subs: [
      ["pilih-kode", "Cara memilih kode"],
      ...TYPE_GUIDE_SPECS.map((s): [string, string] => [`jenis-${s.code}`, s.code]),
      ["nama-surat", "Nama surat tanpa kode sendiri"],
      ["kode-lama", "Kode lama"],
    ],
  },
  { id: "staf", label: "Panduan Staf", desc: "Mengajukan nomor, menunggu persetujuan, mengunggah bukti." },
  { id: "admin-unit", label: "Panduan Admin Unit", desc: "Memberi nomor, menyetujui draf, sisipan, surat masuk.", subs: ADMIN_SUBS },
  { id: "super-admin", label: "Panduan Super Admin", desc: "Akun, unit, jenis surat, penerapan aturan 2027.", subs: SUPER_SUBS },
  {
    id: "pengiriman",
    label: "Mengirim surat dan konfirmasi diterima",
    desc: "Penerima di UNIGA menekan Sudah diterima; pengiriman ke luar dicatat.",
  },
  { id: "status", label: "Arti status surat", desc: "Menunggu Persetujuan, Menunggu Bukti, Terbit, dan lainnya." },
  { id: "masalah", label: "Masalah yang sering terjadi", desc: "Salah pilih jenis, lupa nomor, gagal unggah, tidak bisa masuk." },
  { id: "bantuan", label: "Minta bantuan", desc: "Ke mana bertanya bila masih bingung." },
];

const SECTION_LABEL = Object.fromEntries(TOC.map((s, i) => [s.id, `${i + 1}. ${s.label}`]));

const OLD_CODES: [string, string][] = [
  ["PER (Peraturan Rektor), PGM / Peng (Pengumuman), SEd, EDAR", "SE"],
  ["SOP", "SK"],
  ["Eks, Ekt, SD, Surat Pengantar, SP lama (Pengantar), surat /UNIGA/ tanpa kode", "EKS"],
  ["Int, ND, Memo, undangan internal", "INT"],
  ["SKet", "SKT"],
  ["SPn (Surat Pernyataan)", "SP"],
  ["MOU", "MOU-TD atau MOU-KK"],
  ["PKS", "PKS-TD, PKS-KK, atau PKS-MT"],
  ["Notula, laporan, telaah staf", "tidak diberi nomor"],
];

export function PanduanContent({ role, policy, inApp }: PanduanProps) {
  const template = policy?.template ?? TEMPLATE_2027;
  const examples = buildExamples(template, 2027, 1);
  const typeGuide = buildTypeGuide(template, 2027, 1);
  const link = (path: string) => (inApp ? `/dashboard${path}` : "/login");
  const youAre = (r: Role) =>
    role === r ? (
      <Badge variant="outline" className="ml-2 border-primary/60 align-middle text-primary">
        Peran Anda
      </Badge>
    ) : null;

  const unitGroups: [string, (code: string) => boolean][] = [
    ["Pimpinan dan Yayasan", (c) => ["UNIGA", "YAS", "101", "102"].includes(c)],
    ["Biro (11x)", (c) => c.startsWith("11")],
    ["Lembaga (12x)", (c) => c.startsWith("12")],
    ["Fakultas", (c) => ["FEB", "FTI", "FISB", "PPS"].includes(c)],
    ["Program studi dan UPM (0xx)", (c) => c.startsWith("0")],
    ["Unit pelaksana (2xx)", (c) => c.startsWith("2")],
  ];

  const quick: QuickQuestion[] = [
    { q: "Saya mau minta nomor surat", id: role === "USER" ? "staf" : "admin-buat" },
    { q: "Kode apa untuk surat undangan, pengantar, atau rekomendasi?", id: "nama-surat" },
    { q: "Bedanya EKS dan INT?", id: "jenis-EKS" },
    { q: "Surat sudah ditandatangani tapi belum ada nomornya", id: "sisipan" },
    { q: "Saya salah ambil nomor", id: "batalkan" },
    { q: "Surat sudah dikirim, bagaimana mencatatnya?", id: "pengiriman" },
    { q: "Cara mengunggah bukti surat", id: "admin-bukti" },
    { q: "Kode unit saya apa?", id: "kode-unit" },
    { q: "Contoh nomor surat", id: "contoh" },
    { q: "Lupa kata sandi atau tidak bisa masuk", id: "masuk" },
    { q: "Arti status surat", id: "status" },
  ];

  return (
    <div id="panduan-root" className="space-y-10 text-[15px] leading-relaxed sm:text-base [&_li_code]:[overflow-wrap:anywhere] [&_p_code]:[overflow-wrap:anywhere]">
      <PanduanToolbar inApp={inApp} />

      {/* Daftar isi */}
      <section id="daftar-isi" className="scroll-mt-40 space-y-5">
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="space-y-3 p-4">
            <p className="text-lg font-semibold">Saya ingin…</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {quick.slice(0, 6).map((x) => (
                <a
                  key={x.q}
                  href={`#${x.id}`}
                  className="rounded-lg border bg-background p-3 font-medium hover:border-primary hover:bg-primary/5"
                >
                  {x.q} <span className="text-primary">→</span>
                </a>
              ))}
            </div>
            {role && (
              <p className="text-muted-foreground">
                Anda masuk sebagai <strong>{ROLE_LABEL[role]}</strong>. Langsung ke{" "}
                <a
                  href={role === "USER" ? "#staf" : role === "ADMIN_UNIT" ? "#admin-unit" : "#super-admin"}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  panduan peran Anda
                </a>
                .
              </p>
            )}
          </CardContent>
        </Card>

        <div>
          <h2 className="mb-1 text-xl font-semibold">Daftar isi</h2>
          <p className="mb-3 text-muted-foreground">
            Klik judul untuk membuka bagiannya. Di akhir setiap bagian ada tombol untuk kembali ke sini.
          </p>
          <ol className="grid gap-3 md:grid-cols-2">
            {TOC.map((item, i) => (
              <li key={item.id} className="rounded-lg border bg-card p-3">
                <a href={`#${item.id}`} className="group flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-primary group-hover:underline">{item.label}</span>
                    <span className="block text-sm text-muted-foreground">{item.desc}</span>
                  </span>
                </a>
                {item.subs && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pl-11">
                    {item.subs.map(([id, label]) => (
                      <a
                        key={id}
                        href={`#${id}`}
                        className="rounded-md border px-2 py-1 text-sm hover:border-primary hover:bg-primary/5"
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 1 */}
      <Section id="mulai" title={SECTION_LABEL["mulai"]}>
        <p>
          Sistem Persuratan UNIGA menggantikan buku nomor. Nomor surat diberikan otomatis oleh sistem,
          berurutan, dan tidak pernah dobel. Setiap surat disimpan bersama bukti foto atau pindaiannya, sehingga
          semua surat bisa dicari kembali kapan saja.
        </p>
        <Flow
          steps={[
            ["Minta nomor", "Pilih unit dan jenis surat, isi perihal dan tujuan."],
            ["Tulis dan tanda tangani surat", "Pakai nomor yang diberikan sistem, persis seperti tertulis."],
            ["Unggah bukti", "Foto atau pindai surat yang sudah ditandatangani."],
            ["Terbit", "Surat tersimpan dan bisa dicari, dicetak, atau didisposisikan."],
          ]}
        />
        <Note>
          Nomor hanya boleh diambil dari sistem. Jangan menulis nomor sendiri atau meminjam nomor unit lain.
          Bila nomor terlewat atau surat terlambat dicatat, gunakan <strong>Surat Sisipan</strong> (bagian 9).
        </Note>
      </Section>

      {/* 2 */}
      <Section id="masuk" title={SECTION_LABEL["masuk"]}>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Buka <strong>surat.unigamalang.ac.id</strong> lalu klik <strong>Masuk</strong>. Ada tiga cara:{" "}
            <strong>Masuk dengan Google</strong> (akun Google kampus @unigamalang.ac.id), <strong>UNIGA SSO</strong>,
            atau email dan kata sandi.
          </li>
          <li>
            Akun dibuat oleh <strong>Super Admin</strong>. Tidak ada pendaftaran mandiri. Bila muncul pesan
            &ldquo;belum terdaftar&rdquo;, hubungi PIC unit atau Super Admin.
          </li>
          <li>
            <strong>Lupa kata sandi:</strong> klik <em>Lupa kata sandi</em> di halaman masuk. Tautan atur ulang
            dikirim ke email @unigamalang.ac.id. Akun dengan email lain dibantu Super Admin (menu Akun Pengguna →
            Reset Kata Sandi).
          </li>
          <li>
            <strong>Ganti kata sandi:</strong> menu <strong>Profil Saya</strong> → <em>Ganti Kata Sandi</em>. Setelah
            diganti, Anda perlu masuk ulang di perangkat lain.
          </li>
          <li>
            Setelah selesai di komputer bersama, klik tombol <strong>Keluar</strong> di menu.
          </li>
          <li>
            Sistem bisa dipakai dari HP. Tombol <em>Ambil Foto</em> memudahkan memotret bukti surat langsung.
          </li>
        </ul>
      </Section>

      {/* 3 */}
      <Section id="peran" title={SECTION_LABEL["peran"]}>
        <p>Setiap akun punya satu peran dan (kecuali Super Admin) satu unit.</p>
        <Table
          head={["Kegiatan", "Staf", "Admin Unit", "Super Admin"]}
          rows={[
            ["Mengajukan permintaan nomor (draf)", "Ya", "Ya", "Ya"],
            ["Memberi nomor surat langsung", "Tidak", "Unitnya sendiri", "Semua unit"],
            ["Menyetujui atau menolak draf staf", "Tidak", "Unitnya sendiri", "Semua unit"],
            ["Mengunggah bukti surat", "Surat buatannya", "Unitnya sendiri", "Semua unit"],
            ["Membuat surat sisipan", "Tidak", "Ya", "Ya"],
            ["Mencatat surat masuk", "Tidak", "Ya", "Ya"],
            ["Membatalkan nomor (VOID)", "Tidak", "Unitnya sendiri", "Semua unit"],
            ["Disposisi surat", "Menerima", "Membuat dan menerima", "Semua"],
            ["Arsip Lama: menambah surat lama", "Tidak", "Unitnya sendiri", "Semua unit"],
            ["Melihat arsip", "Unitnya dan surat untuk unitnya", "Unitnya, surat untuk unitnya, disposisi", "Semua unit"],
            ["Laporan dan ekspor CSV/XLSX", "Unitnya sendiri", "Unitnya sendiri", "Semua unit"],
            ["Akun, unit, jenis surat, aturan penomoran", "Tidak", "Tidak", "Ya"],
            ["Tiket laporan dan Audit Log", "Tidak", "Tidak", "Ya"],
          ]}
        />
      </Section>

      {/* 4 */}
      <Section id="aturan" title={SECTION_LABEL["aturan"]}>
        {policy ? (
          <Note tone="ok">
            Aturan ini <strong>berlaku sejak{" "}
            {policy.appliedAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "long" })}</strong>.
            Nomor yang terbit sebelumnya tetap sah dengan bentuk lamanya.
          </Note>
        ) : (
          <Note>
            Aturan ini <strong>mulai berlaku Januari 2027</strong>, setelah Super Admin menerapkannya. Sampai saat
            itu sistem masih memberi nomor bentuk lama. Nomor yang sudah terbit tidak pernah diubah.
          </Note>
        )}
        <p className="rounded-md border bg-muted/40 p-3 text-center font-mono text-base">
          nomor urut / [kode prodi /] jenis surat / unit / UNIGA / bulan / tahun
        </p>
        <Table
          head={["Penanda tangan", "Bentuk", "Contoh"]}
          nowrap={[2]}
          rows={[
            ["Rektor: SK, SE, MOU, PKS", "nomor/jenis/UNIGA/bulan/tahun", examples.find((e) => e.unitCode === "UNIGA")!.number],
            ["Surat lain yang ditandatangani Rektor atau Wakil Rektor", "nomor/jenis/unit.tanda/UNIGA/bulan/tahun", examples.find((e) => e.signedBy === "REKTOR")!.number],
            ["Yayasan", "nomor/jenis/YAS/bulan/tahun", examples.find((e) => e.unitCode === "YAS")!.number],
            ["Wakil Rektor, biro, lembaga, unit pelaksana, fakultas", "nomor/jenis/unit/UNIGA/bulan/tahun", examples.find((e) => e.unitCode === "101")!.number],
            ["Program studi dan UPM", "nomor/prodi/jenis/fakultas/UNIGA/bulan/tahun", examples.find((e) => e.unitCode === "011" && !e.insert)!.number],
          ]}
        />
        <p className="font-semibold">Aturan penulisan</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            <strong>Kode unit = unit yang menyiapkan surat. Angka sesudah titik = pimpinan yang menandatangani.</strong>{" "}
            Tanpa titik: kepala unit itu sendiri. <span className="font-mono">.0</span> Rektor,{" "}
            <span className="font-mono">.1</span> Wakil Rektor I, <span className="font-mono">.2</span> Wakil Rektor II.
            Contoh: surat yang disiapkan BAU dan ditandatangani Rektor{" "}
            <span className="font-mono">{examples.find((e) => e.signedBy === "REKTOR")!.number}</span>. Pilih di kolom{" "}
            <em>Ditandatangani oleh</em> saat mengambil nomor; nomor urutnya tetap satu urutan dengan surat unit itu.
            Pengecualian: SK, SE, MOU, dan PKS yang ditandatangani Rektor cukup UNIGA, nomornya diambil BAU di unit UNIGA.
            Surat internal (INT) tidak boleh memakai UNIGA saja. Surat <em>a.n. Rektor</em> yang ditandatangani
            Wakil Rektor memakai titik Wakil Rektor itu (<span className="font-mono">.1</span> atau{" "}
            <span className="font-mono">.2</span>): angka sesudah titik menunjukkan siapa yang benar-benar menandatangani.
          </li>
          <li>
            <strong>Panitia dan memo:</strong> panitia sementara (misalnya panitia wisuda) tidak punya kode unit sendiri;
            suratnya memakai kode unit penanggung jawabnya (wisuda: BAAK, 112). Memo dinas memakai jenis INT.
          </li>
          <li>
            <strong>Nomor urut tanpa nol di depan:</strong> 1, 2, 24, bukan 001 atau 024.
          </li>
          <li>
            <strong>Nomor urut berjalan per unit, per jenis surat, per tahun.</strong> ST FEB dan SKT FEB punya urutan
            sendiri-sendiri. Semua urutan kembali ke 1 setiap 1 Januari, tidak setiap bulan.
          </li>
          <li>
            <strong>Bulan ditulis angka Romawi</strong> (I sampai XII), mengikuti tanggal nomor diambil. Untuk surat
            sisipan, bulan mengikuti tanggal surat yang diisi.
          </li>
          <li>
            <strong>Pemisah hanya garis miring, tanpa spasi.</strong> Tanda titik pada nomor urut berarti sisipan (36.1); pada kode unit berarti penanda tangan (111.0).
            Tanda hubung hanya di kode kerja sama (MOU-TD, PKS-MT).
          </li>
          <li>
            <strong>Kode prodi dipakai</strong> bila surat Dekan menyangkut satu prodi (misalnya SK Mengajar) atau
            ditandatangani Kaprodi. Surat fakultas lainnya tanpa kode prodi.
          </li>
          <li>Salin nomor dari sistem apa adanya ke surat. Jangan diubah, disingkat, atau diberi spasi.</li>
        </ol>
      </Section>

      {/* 5 */}
      <Section id="contoh" title={SECTION_LABEL["contoh"]}>
        <p>
          Contoh di bawah dibuat oleh sistem dengan aturan yang sama dengan nomor sungguhan, untuk Januari 2027.
          Angka urut hanya ilustrasi.
        </p>
        {EXAMPLE_GROUPS.map((group) => (
          <div key={group} className="space-y-2">
            <SubTitle id={`contoh-${slug(group)}`} crumb={SECTION_LABEL.contoh}>
              {group}
            </SubTitle>
            <Table
              head={["Nomor", "Penanda tangan", "Keperluan", "Jenis", "Keterangan"]}
              mono={0}
              nowrap={[3]}
              rows={examples
                .filter((e) => e.group === group)
                .map((e) => [e.number, e.signer, e.situation, e.typeCode, e.note])}
            />
          </div>
        ))}
      </Section>

      {/* 6 */}
      <Section id="kode-unit" title={SECTION_LABEL["kode-unit"]}>
        <p>
          Rektor memakai <strong>UNIGA</strong>, Yayasan <strong>YAS</strong>, fakultas memakai singkatan huruf, dan
          unit lain memakai angka tiga digit. Angka pertama menunjukkan kelompoknya: <strong>0</strong> prodi dan
          UPM (ditulis bersama kode fakultas), <strong>1</strong> pimpinan, biro, dan lembaga, <strong>2</strong> unit
          pelaksana.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {unitGroups.map(([label, match]) => (
            <div key={label}>
              <SubTitle id={`unit-${slug(label)}`} crumb={SECTION_LABEL["kode-unit"]}>
                {label}
              </SubTitle>
              <Table
                head={["Kode", "Unit"]}
                mono={0}
                rows={UNITS_2027.filter((u) => match(u.code)).map((u) => [
                  u.code,
                  u.layout.kind === "prodi" ? `${u.name} (${u.layout.faculty})` : u.name,
                ])}
              />
            </div>
          ))}
        </div>
        <Note>
          <strong>Unit yang belum ada di daftar</strong> (misalnya unit pelaksana baru) akan diberi kode oleh Super
          Admin dengan nomor berikutnya di kelompoknya: unit pelaksana 211, 212, dan seterusnya; biro 113; lembaga
          123; prodi baru angka berikutnya di fakultasnya (misalnya 025 di FTI). Sampai kodenya dibuat, unit
          tersebut belum bisa mengambil nomor sendiri. Hubungi Super Admin bila unit Anda belum ada.
        </Note>
      </Section>

      {/* 7 */}
      <Section id="kode-jenis" title={SECTION_LABEL["kode-jenis"]}>
        <p>
          Kode jenis menunjukkan <strong>macam naskahnya</strong>, bukan siapa penerimanya atau siapa yang menyiapkan.
          Ada 15 kode. Pilih kode sebelum mengambil nomor: nomor yang sudah keluar tidak bisa dipindah ke jenis lain,
          hanya bisa dibatalkan.
        </p>
        <Table
          head={["Kode", "Jenis surat", "Singkatnya"]}
          mono={0}
          rows={typeGuide.map((t) => [
            <a key={t.code} href={`#jenis-${t.code}`} className="font-semibold text-primary underline underline-offset-2">
              {t.code}
            </a>,
            t.name,
            t.what,
          ])}
        />

        <SubTitle id="pilih-kode" crumb={SECTION_LABEL["kode-jenis"]}>Cara memilih kode</SubTitle>
        <p>Jawab pertanyaan berikut dari atas. Jawaban &ldquo;ya&rdquo; yang pertama menentukan kodenya.</p>
        <Table head={["Pertanyaan", "Bila ya, pakai"]} rows={CHOOSE_STEPS} />

        {typeGuide.map((t) => (
          <div
            key={t.code}
            id={`jenis-${t.code}`}
            data-cari={`${t.code} — ${t.name}`}
            data-crumb={SECTION_LABEL["kode-jenis"]}
            className="scroll-mt-40 space-y-2 rounded-lg border p-4"
          >
            <h3 className="flex flex-wrap items-baseline gap-2 text-lg font-semibold">
              <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-primary">{t.code}</span>
              {t.name}
            </h3>
            <p>{t.what}</p>
            <p className="text-muted-foreground">
              <strong className="text-foreground">Bentuknya:</strong> {t.form}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <p className="font-medium">Dipakai untuk</p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {t.useFor.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-medium">Jangan tertukar</p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {t.notFor.map(([s, c]) => (
                    <li key={s}>
                      {s} → <span className="font-mono font-semibold">{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p>
              <strong>Penanda tangan:</strong> {t.signers}
              {t.oldCodes ? (
                <>
                  {" "}
                  <strong>Kode lama:</strong> {t.oldCodes}.
                </>
              ) : null}
            </p>
            {t.note ? <Note>{t.note}</Note> : null}
            <Table
              head={["Contoh nomor", "Surat", "Penanda tangan"]}
              mono={0}
              rows={t.examples.map((e) => [e.number, e.letter, e.signer])}
            />
            <p className="flex flex-wrap gap-4 pt-1 text-sm">
              <a href="#kode-jenis" className="font-medium text-primary hover:underline">
                ↑ Kembali ke daftar 15 kode
              </a>
              <a href="#daftar-isi" className="font-medium text-primary hover:underline">
                ↑ Daftar isi
              </a>
            </p>
          </div>
        ))}

        <SubTitle id="nama-surat" crumb={SECTION_LABEL["kode-jenis"]}>Nama surat yang tidak punya kode sendiri</SubTitle>
        <p>Banyak surat disebut menurut keperluannya. Kodenya mengikuti tabel ini.</p>
        <Table head={["Disebut", "Penjelasan", "Kode"]} nowrap={[2]} rows={NAME_TO_CODE} />

        <SubTitle id="kode-lama" crumb={SECTION_LABEL["kode-jenis"]}>Padanan kode lama</SubTitle>
        <Table head={["Kode lama", "Sekarang"]} rows={OLD_CODES} />
        <p className="text-muted-foreground">
          Tanda hubung pada kode kerja sama: TD = tridharma, KK = kelas kerja sama, MT = mitra dan vendor. MOU adalah
          payung (ditandatangani Rektor), PKS adalah perjanjian pelaksanaannya. Angka urut pada contoh hanya ilustrasi.
        </p>
      </Section>

      {/* 8 */}
      <Section id="staf" title={<>{SECTION_LABEL.staf}{youAre("USER")}</>}>
        <p>
          Staf menyiapkan permintaan nomor. Nomor resmi diberikan setelah Admin Unit menyetujui, jadi tidak ada nomor
          yang terbuang bila permintaan ditolak.
        </p>
        <Steps
          items={[
            ["Buka Buat Nomor Surat", "Unit Anda sudah terpilih. Pilih Jenis Surat sesuai daftar di bagian 7."],
            ["Isi Perihal dan Tujuan", "Perihal = isi singkat surat. Tujuan = penerima seperti tertulis di surat. Pilih juga Penerima di UNIGA dan tulis Penerima di luar UNIGA (lihat bagian 11)."],
            ["Klik Ajukan Draf ke Admin Unit", "Draf tampil di Pengarsipan dengan nomor \"Menunggu nomor\" dan status Menunggu Persetujuan."],
            ["Tunggu persetujuan", "Bila disetujui, nomor resmi muncul dan status menjadi Menunggu Bukti. Bila ditolak, draf dihapus dari daftar tanpa memakai nomor."],
            ["Tulis nomor di surat", "Salin nomor persis seperti di sistem, lalu mintakan tanda tangan."],
            ["Unggah bukti", "Di Pengarsipan, klik Unggah Bukti Surat pada surat Anda. Status menjadi Terbit."],
            ["Kirim dan catat", "Unit di UNIGA menerima surat otomatis. Untuk penerima luar, setelah dikirim klik Pengiriman → Tandai terkirim."],
          ]}
        />
        <ul className="list-disc space-y-1 pl-5">
          <li>Staf melihat arsip unitnya sendiri. Draf yang belum disetujui masih bisa Anda hapus.</li>
          <li>Disposisi yang ditujukan kepada Anda muncul di menu <strong>Disposisi</strong>. Tandai selesai setelah ditindaklanjuti.</li>
          <li>Staf boleh mengajukan surat sisipan atau mencatat surat masuk sebagai draf. Draf itu baru berlaku setelah Admin Unit memeriksa dan menyetujuinya.</li>
        </ul>
      </Section>

      {/* 9 */}
      <Section id="admin-unit" title={<>{SECTION_LABEL["admin-unit"]}{youAre("ADMIN_UNIT")}</>}>
        <SubTitle id="admin-buat" crumb={SECTION_LABEL["admin-unit"]}>a. Membuat nomor surat</SubTitle>
        <Steps
          items={[
            ["Buka Buat Nomor Surat", "Unit Penerbit = unit Anda. Pilih Jenis Surat."],
            ["Periksa pratinjau nomor", "Kotak \"Nomor yang akan dihasilkan\" menunjukkan nomor berikutnya. Pastikan unit dan jenisnya benar."],
            ["Isi Perihal, Tujuan, dan penerima", "Penerima di UNIGA (termasuk tembusan) menerima surat lewat aplikasi setelah Terbit. Penerima di luar UNIGA dicatat pengirimannya (bagian 11)."],
            ["Klik Alokasikan Nomor", "Nomor menjadi milik surat ini dan tidak dapat dipakai orang lain. Status: Menunggu Bukti."],
            ["Unggah bukti", "Langsung dari layar hasil, atau nanti dari Pengarsipan. Bukti wajib diunggah paling lambat 14 hari."],
          ]}
        />
        <SubTitle id="admin-bukti" crumb={SECTION_LABEL["admin-unit"]}>b. Mengunggah bukti</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Format: PDF, JPG, PNG, atau WEBP, paling besar 25 MB. Beberapa foto halaman otomatis digabung menjadi satu PDF.</li>
          <li>Di HP, pilih <em>Ambil Foto</em> untuk memotret langsung. Pastikan nomor, tanda tangan, dan cap terbaca.</li>
          <li>Berkas disimpan privat di Google Drive kampus dan diberi nama sesuai nomor surat. Jangan menutup halaman saat unggahan berjalan.</li>
        </ul>
        <SubTitle id="admin-setujui" crumb={SECTION_LABEL["admin-unit"]}>c. Menyetujui atau menolak draf staf</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Draf staf muncul di <strong>Pengarsipan</strong> dengan status Menunggu Persetujuan (angka merah di menu menunjukkan jumlahnya).</li>
          <li>Klik <strong>Setujui</strong> (ikon centang) untuk memberi nomor resmi, atau <strong>Tolak</strong> dengan alasan. Draf yang ditolak tidak memakai nomor.</li>
        </ul>
        <SubTitle id="sisipan" crumb={SECTION_LABEL["admin-unit"]}>d. Surat sisipan (nomor terlambat atau mundur)</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Di Buat Nomor Surat, centang <strong>Buat Surat Sisipan</strong>.</li>
          <li>Isi angka sisipan, misalnya <code>36.1</code> untuk surat yang disisipkan setelah nomor 36. Bagian lain nomor diisi sistem.</li>
          <li>Angka sisipan selalu <strong>nomor yang sudah keluar + titik + angka/huruf</strong> (<code>36.1</code>, <code>24.A</code>). Angka tanpa titik (<code>37</code>) atau nomor yang belum keluar ditolak sistem, karena akan bentrok dengan nomor otomatis.</li>
          <li>Isi <strong>Tanggal Surat</strong> sebenarnya (bulan pada nomor mengikuti tanggal ini) dan <strong>Alasan Sisipan</strong> (minimal 5 karakter).</li>
          <li>Sisipan tidak memajukan nomor urut biasa dan tercatat permanen di Audit Log. Pakai hanya bila benar-benar perlu.</li>
        </ul>
        <SubTitle id="surat-masuk" crumb={SECTION_LABEL["admin-unit"]}>e. Mencatat surat masuk</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Di <strong>Pengarsipan</strong>, klik <strong>Tambah Arsip Manual</strong>, pilih Arah Surat = <strong>Surat Masuk</strong>.</li>
          <li>Isi nomor surat dari pengirim (apa adanya), Pengirim Eksternal, tanggal, perihal, dan unggah pindaiannya.</li>
          <li>Klik ikon <strong>Tanda terima</strong> untuk mencetak tanda terima surat masuk ukuran A5.</li>
        </ul>
        <SubTitle id="disposisi" crumb={SECTION_LABEL["admin-unit"]}>f. Disposisi</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Pada surat di Pengarsipan, klik ikon <strong>Disposisi</strong>. Pilih pengguna atau unit tujuan, tulis Instruksi, dan Batas Waktu bila perlu.</li>
          <li>Penerima melihatnya di menu <strong>Disposisi</strong> dan menandai bila sudah diproses. Unit tujuan juga bisa membaca suratnya.</li>
        </ul>
        <SubTitle id="batalkan" crumb={SECTION_LABEL["admin-unit"]}>g. Membatalkan nomor</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nomor yang tidak jadi dipakai (salah jenis, surat batal) dibatalkan dengan ikon <strong>Batalkan nomor (VOID)</strong> dan alasan.</li>
          <li>Hanya surat berstatus Menunggu Bukti atau Melewati Batas yang bisa dibatalkan. Nomor yang dibatalkan tidak dipakai ulang, supaya urutan tetap jujur.</li>
          <li>Salah pilih jenis surat? Batalkan, lalu buat nomor baru dengan jenis yang benar.</li>
        </ul>
        <SubTitle id="cari-laporan" crumb={SECTION_LABEL["admin-unit"]}>h. Mencari, mencetak, dan laporan</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Kotak pencarian di Pengarsipan mencari nomor, perihal, atau tujuan. Filter dapat digabung: arah, unit, jenis, tahun, status, tanggal.</li>
          <li>Tombol <strong>CSV</strong>, <strong>XLSX</strong>, dan <strong>Cetak</strong> mengikuti filter yang sedang aktif.</li>
          <li>Menu <strong>Laporan</strong>: surat per periode, disposisi, tiket, dan aktivitas pengguna.</li>
        </ul>
        <SubTitle id="arsip-lama" crumb={SECTION_LABEL["admin-unit"]}>i. Arsip Lama</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Untuk surat sebelum sistem dipakai. Klik <strong>Tambah surat lama</strong>, isi data dan lokasi dokumen fisik, unggah pindaian.</li>
          <li>Arsip Lama tidak memakai nomor urut surat baru. Tandai <strong>Rahasia</strong> bila hanya boleh dilihat Admin Unit dan Super Admin.</li>
          <li><strong>Periksa keutuhan</strong> membuktikan berkas tidak berubah sejak diunggah. Mengganti berkas wajib disertai alasan; versi lama tetap tersimpan.</li>
        </ul>
        <SubTitle id="jenis-belum-ada" crumb={SECTION_LABEL["admin-unit"]}>j. Jenis surat yang belum tersedia</SubTitle>
        <p>
          Ajukan lewat menu <strong>Pengajuan Jenis Surat</strong> (kode usulan, nama, alasan). Super Admin menyetujui
          atau menolak. Sebelum mengajukan, cek dulu bagian 7: kebanyakan kebutuhan sudah tertampung di EKS, INT, atau
          SKT.
        </p>
      </Section>

      {/* 10 */}
      <Section id="super-admin" title={<>{SECTION_LABEL["super-admin"]}{youAre("SUPER_ADMIN")}</>}>
        <SubTitle id="sa-akun" crumb={SECTION_LABEL["super-admin"]}>a. Akun pengguna</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Menu <strong>Akun Pengguna</strong> → <em>Tambah Akun Baru</em>: nama, email institusi, peran, unit.</li>
          <li>Email @unigamalang.ac.id masuk dengan Google kampus. Email lain hanya untuk kebutuhan khusus.</li>
          <li><em>Edit Akun</em> untuk mengganti peran atau unit; pengguna otomatis keluar dan harus masuk ulang. <em>Reset Kata Sandi</em> bila pengguna lupa.</li>
          <li>Pegawai pindah atau berhenti: nonaktifkan akunnya, jangan dipinjamkan. Satu orang satu akun.</li>
          <li>SK, SE, MOU, dan PKS Rektor dinomori oleh akun BAU di unit UNIGA. Surat lain yang disiapkan BAU, termasuk yang ditandatangani Rektor atau Wakil Rektor, memakai akun di unit 111 dengan pilihan <em>Ditandatangani oleh</em>.</li>
        </ul>
        <SubTitle id="sa-unit" crumb={SECTION_LABEL["super-admin"]}>b. Unit dan unit baru</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Menu <strong>Unit</strong> → isi kode dan nama. Kode mengikuti bagian 6: unit pelaksana baru 211, 212, dan seterusnya.</li>
          <li>
            Kolom template boleh dikosongkan: setelah aturan 2027 diterapkan, unit baru otomatis memakai{" "}
            <code>{unitTemplate(template, { kind: "unit" })}</code>.
          </li>
          <li>
            Untuk prodi baru, isi template sendiri dengan kode fakultasnya, misalnya{" "}
            <code>{unitTemplate(template, { kind: "prodi", faculty: "FTI" })}</code>.
          </li>
          <li><em>Atur No.</em> mengubah nomor terakhir per jenis surat, hanya untuk melanjutkan buku nomor manual. Jangan dipakai untuk menambal nomor terlewat.</li>
          <li>Unit yang tidak dipakai dinonaktifkan, bukan dihapus. Kodenya tidak bisa dipakai unit lain.</li>
        </ul>
        <SubTitle id="sa-jenis" crumb={SECTION_LABEL["super-admin"]}>c. Jenis surat</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Menu <strong>Jenis Surat</strong>: tambah, ubah nama, atau nonaktifkan. Jenis bisa untuk semua unit (Global) atau unit tertentu saja.</li>
          <li>Pengajuan dari Admin Unit tampil di halaman yang sama. Tolak dengan alasan bila sudah tertampung jenis yang ada.</li>
        </ul>
        <SubTitle id="sa-aturan" crumb={SECTION_LABEL["super-admin"]}>d. Aturan Penomoran (penerapan 2027)</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li>Menu <strong>Aturan Penomoran</strong> menampilkan pratinjau: unit dan jenis yang diganti kodenya, yang ditambah, dan yang dinonaktifkan.</li>
          <li>Tekan <strong>Terapkan</strong> pada <strong>1–3 Januari 2027</strong>, setelah cadangan database dibuat. Bila ditekan pada bulan Desember, sisa nomor Desember ikut berbentuk baru.</li>
          <li>Tidak ada tombol batal. Pemulihan hanya lewat cadangan database.</li>
          <li>Bulan angka (bukan Romawi): ganti template sebelum menekan Terapkan.</li>
          <li>Koreksi kecil setelah diterapkan dilakukan di menu Unit atau Jenis Surat.</li>
        </ul>
        <SubTitle id="sa-tiket" crumb={SECTION_LABEL["super-admin"]}>e. Tiket, audit, dan Arsip Lama</SubTitle>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Tiket Laporan</strong>: balas dan tutup laporan masalah dari pengguna.</li>
          <li><strong>Audit Log</strong>: siapa mengubah apa dan kapan, termasuk semua sisipan, pembatalan, dan perubahan akun.</li>
          <li>Arsip Lama yang keliru <strong>ditarik</strong> dengan alasan (tidak dihapus). Catatan yang ditarik dibekukan.</li>
        </ul>
      </Section>

      <Section id="pengiriman" title={SECTION_LABEL["pengiriman"]}>
        <p>
          Nomor dan scan saja belum membuktikan surat sampai ke penerima. Karena itu setiap surat keluar punya catatan{" "}
          <strong>Pengiriman</strong>. Status Terbit tidak menunggu catatan ini: nomor tetap sah walaupun surat belum dikirim.
        </p>
        <Table
          head={["Penerima", "Cara sampai", "Bukti di aplikasi"]}
          rows={[
            [
              "Unit di UNIGA (termasuk tembusan)",
              "Otomatis lewat aplikasi setelah Terbit, ditambah email ke admin unit penerima",
              "Unit penerima menekan Sudah diterima; tanggal, jam, dan namanya tercatat",
            ],
            [
              "Di luar UNIGA (instansi, mitra, perorangan)",
              "Diantar, pos, email, WhatsApp, atau diambil sendiri",
              "Pengirim menandai terkirim: cara, tanggal, dan keterangan (resi, alamat email, nama yang menerima)",
            ],
          ]}
        />
        <Steps
          items={[
            ["Isi penerima saat ambil nomor", "Pilih unit di Penerima di UNIGA; tulis Penerima di luar UNIGA satu per baris. Bisa ditambah nanti."],
            ["Unggah scan surat bertanda tangan", "Status Terbit. Unit penerima di UNIGA langsung mendapat surat dan email."],
            ["Kirim ke penerima luar, lalu catat", "Pengarsipan → tombol Pengiriman (ikon truk) → Tandai terkirim → pilih cara, tanggal, isi keterangan."],
            ["Unit penerima mengonfirmasi", "Admin unit penerima membuka surat dari email atau Pengarsipan → Pengiriman → Sudah diterima."],
          ]}
        />
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Di daftar Pengarsipan, label <strong>Terkirim 1/2 · Diterima 0/3</strong> menunjukkan kemajuannya: kuning belum
            lengkap, hijau lengkap.
          </li>
          <li>
            Filter <strong>Belum terkirim / belum diterima</strong> di Pengarsipan menampilkan semua surat yang belum
            tuntas. BAU memakainya untuk memantau seluruh unit.
          </li>
          <li>
            Pengingat otomatis lewat email: pengirim diingatkan bila penerima luar belum dicatat terkirim setelah 2 hari;
            unit penerima diingatkan bila belum menekan Sudah diterima setelah 3 hari.
          </li>
          <li>
            Screenshot WhatsApp tidak wajib. Bila dikirim lewat WA, tulis di keterangan misalnya &quot;WA ke Pak X, sudah
            centang biru&quot;. Surat penting sebaiknya juga dikirim fisik dengan tanda terima.
          </li>
        </ul>
      </Section>

      <Section id="status" title={SECTION_LABEL["status"]}>
        <Table
          head={["Status", "Artinya", "Yang perlu dilakukan"]}
          rows={[
            ["Menunggu Persetujuan", "Draf staf, belum bernomor", "Admin Unit menyetujui atau menolak"],
            ["Menunggu Bukti", "Nomor sudah diberikan, bukti belum diunggah", "Unggah bukti paling lambat 14 hari"],
            ["Melewati Batas", "Lebih dari 14 hari tanpa bukti", "Segera unggah bukti, atau batalkan bila surat tidak jadi"],
            ["Terbit", "Bukti lengkap, surat resmi tersimpan", "Kirim surat dan catat pengirimannya (bagian 11)"],
            ["Dibatalkan", "Nomor tidak dipakai, alasan tersimpan", "Tidak ada; nomornya tidak dipakai ulang"],
          ]}
        />
      </Section>

      {/* 12 */}
      <Section id="masalah" title={SECTION_LABEL["masalah"]}>
        <Faq
          idPrefix="masalah"
          crumb={SECTION_LABEL.masalah}
          items={[
            ["Salah memilih jenis surat atau unit.", "Batalkan nomor tersebut (VOID) dengan alasan, lalu buat nomor baru yang benar. Jangan mengubah nomor di surat secara manual."],
            ["Surat sudah ditandatangani tetapi belum diambilkan nomor.", "Buat surat sisipan dengan tanggal surat sebenarnya dan alasan keterlambatan."],
            ["Nomor yang tampil berbeda dari contoh.", "Periksa unit penerbit dan pilihan Ditandatangani oleh. Kode unit = unit yang menyiapkan; .0 Rektor, .1 Wakil Rektor I, .2 Wakil Rektor II. SK, SE, dan MOU Rektor diambil BAU di unit UNIGA."],
            ["Unggah bukti gagal.", "Periksa ukuran (maks. 25 MB) dan sinyal. Coba lagi dari Pengarsipan → Unggah Bukti Surat. Jangan menutup halaman saat proses berjalan."],
            ["Tidak bisa masuk.", "Pakai akun Google kampus untuk email @unigamalang.ac.id. Bila muncul \"belum terdaftar\", minta Super Admin membuatkan akun. Lupa kata sandi: pakai Lupa kata sandi."],
            ["Tidak melihat surat unit lain.", "Wajar: tiap unit hanya melihat suratnya sendiri, surat yang dikirim atau ditembuskan kepadanya, dan surat yang didisposisikan kepadanya."],
            ["Penerima mengaku belum menerima surat.", "Buka Pengarsipan → Pengiriman pada surat itu. Unit di UNIGA: lihat apakah sudah menekan Sudah diterima. Penerima luar: lihat cara, tanggal, dan keterangan kirim yang dicatat."],
            ["Unit saya mendapat email \"Surat untuk Unit Anda\".", "Buka tautannya, baca suratnya, lalu tekan Sudah diterima di jendela Pengiriman."],
            ["Jenis surat yang dibutuhkan tidak ada.", "Cek padanan di bagian 7. Bila memang belum ada, Admin Unit mengajukan lewat Pengajuan Jenis Surat."],
            ["Unit saya belum punya kode.", "Hubungi Super Admin; kode baru diberikan dengan nomor berikutnya di kelompok unit Anda (bagian 6)."],
            ["Halaman pertama terasa lambat.", "Wajar setelah sistem lama tidak dipakai: permintaan pertama butuh beberapa detik, berikutnya normal."],
          ]}
        />
      </Section>

      {/* 13 */}
      <Section id="bantuan" title={SECTION_LABEL["bantuan"]}>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Di dalam aplikasi, klik <strong>Laporkan Masalah</strong> di bagian atas halaman. Tulis judul, jelaskan
            masalahnya, dan lampirkan tangkapan layar bila ada. Balasan muncul di menu <strong>Laporan Saya</strong>.
          </li>
          <li>Untuk akun, kode unit, dan jenis surat: hubungi Super Admin di BAU.</li>
          <li>
            Pencarian SK publik: <a className="text-primary hover:underline" href="/publik/sk">surat.unigamalang.ac.id/publik/sk</a>.
            SK dan Surat Edaran baru hanya tampil di sana bila dicentang <strong>Tampilkan di pencarian SK publik</strong> saat
            membuat nomor. Admin unit dapat mengubahnya nanti lewat ikon bola dunia di Pengarsipan. Jangan tampilkan surat
            tentang orang tertentu atau yang bersifat rahasia.
          </li>
        </ul>
        {!inApp && (
          <p>
            <Link href={link("/generate")} className="font-medium text-primary hover:underline">
              Masuk ke sistem →
            </Link>
          </p>
        )}
      </Section>

      <PanduanHelp quick={quick} inApp={inApp} />
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} data-cari={SECTION_LABEL[id]} className="scroll-mt-40 space-y-3">
      <h2 className="border-b-2 border-primary/30 pb-1 text-2xl font-semibold">{title}</h2>
      {children}
      <p className="pt-2">
        <a
          href="#daftar-isi"
          className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5"
        >
          ↑ Kembali ke daftar isi
        </a>
      </p>
    </section>
  );
}

function SubTitle({ id, crumb, children }: { id?: string; crumb?: string; children: React.ReactNode }) {
  return (
    <h3
      id={id}
      data-cari={id ? String(children) : undefined}
      data-crumb={crumb}
      className="scroll-mt-40 pt-3 text-lg font-semibold"
    >
      {children}
    </h3>
  );
}

function Note({ children, tone = "warn" }: { children: React.ReactNode; tone?: "warn" | "ok" }) {
  const cls =
    tone === "ok"
      ? "border-emerald-500/40 bg-emerald-500/5"
      : "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200";
  return <div className={`rounded-md border p-3 ${cls}`}>{children}</div>;
}

function Table({
  head,
  rows,
  mono,
  nowrap = [],
}: {
  head: string[];
  rows: React.ReactNode[][];
  mono?: number;
  nowrap?: number[];
}) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-muted/60">
          <tr>
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t align-top">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`px-3 py-2 ${j === mono ? "whitespace-nowrap font-mono" : nowrap.includes(j) ? "whitespace-nowrap" : ""}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Flow({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-4">
      {steps.map(([title, body], i) => (
        <li key={title} className="rounded-md border bg-card p-3">
          <p className="text-xs font-semibold text-primary">Langkah {i + 1}</p>
          <p className="font-semibold">{title}</p>
          <p className="text-muted-foreground">{body}</p>
        </li>
      ))}
    </ol>
  );
}

function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="space-y-2">
      {items.map(([title, body], i) => (
        <li key={title} className="flex gap-3 rounded-md border bg-card p-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{title}</p>
            <p className="text-muted-foreground">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Faq({ items, idPrefix, crumb }: { items: [string, string][]; idPrefix: string; crumb: string }) {
  return (
    <div className="space-y-2">
      {items.map(([q, a], i) => (
        <details
          key={q}
          id={`${idPrefix}-${i + 1}`}
          data-cari={q}
          data-crumb={crumb}
          className="scroll-mt-40 rounded-md border bg-card p-3"
        >
          <summary className="cursor-pointer font-semibold">{q}</summary>
          <p className="mt-2 text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  );
}
