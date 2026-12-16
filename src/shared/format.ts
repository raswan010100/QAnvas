// Pustaka format nilai (Generate File, Baca File, Verify), misalnya 75000 → 00000007500000.
// Satu daftar filter dipakai dua cara, jadi hasilnya selalu sama:
//   1. di dalam {{ }}:   {{nasabah.saldo|desimal:2|pad:14}}
//   2. jendela Format:   langkah-langkah yang dipilih dari katalog (disimpan sebagai fmt.steps)
// Nilai kosong tidak diformat (tetap kosong), kecuali dengan filter "kosong:X".

export interface FormatStep {
  name: string;
  arg: string | null;
}

/** Format yang tersimpan di kartu. `steps` = cara baru; isian lain = jendela format versi awal. */
export interface ValueFormat {
  steps?: FormatStep[];
  date?: string;
  decimals?: number | string;
  thousands?: "" | "id" | "en";
  letterCase?: "" | "upper" | "lower";
  width?: number | string;
  fill?: "zero" | "spaceRight" | "spaceLeft";
  overflow?: "fail" | "cut";
}

type ArgKind = "int" | "number" | "text";
interface ArgSpec {
  kind: ArgKind;
  label: string;
  placeholder: string;
  /** boleh kosong (filter tanpa argumen juga sah) */
  optional?: boolean;
  min?: number;
  max?: number;
}

export interface FilterDef {
  name: string;
  group: GroupId;
  label: string;
  desc: string;
  arg?: ArgSpec;
  /** argumen awal saat ditambahkan dari katalog */
  initial?: string;
  example: [input: string, step: string, output: string];
  run: (v: unknown, arg: string | null) => unknown;
}

export const FORMAT_GROUPS = [
  { id: "number", label: "Angka" },
  { id: "text", label: "Teks" },
  { id: "length", label: "Panjang & perataan" },
  { id: "date", label: "Tanggal & waktu" },
  { id: "code", label: "Kode" },
  { id: "empty", label: "Nilai kosong" },
] as const;
type GroupId = (typeof FORMAT_GROUPS)[number]["id"];

// ---------- bantuan ----------

const MAX_WIDTH = 1000;
const text = (v: unknown) => (v === null || v === undefined ? "" : v instanceof Date ? dateText(v, "YYYY-MM-DD") : String(v));

/** Angka dari nilai DB/teks: 75000, "75000.00", "75.000,50" (format Indonesia), "-1250", "Rp 75.000". */
export function toNumberLoose(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  let s = String(v).trim().replace(/\s/g, "").replace(/^Rp\.?/i, "");
  // titik sebagai pemisah ribuan Indonesia (75.000, 1.250.000,50); "0.125" tetap desimal
  if ((/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) || /^-?\d+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,(?=\d{3}(\D|$))/g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

function num(v: unknown, filter: string): number {
  const n = toNumberLoose(v);
  if (Number.isNaN(n)) throw new Error(`nilai "${text(v)}" bukan angka (|${filter})`);
  return n;
}

/** Angka utuh tanpa notasi ilmiah, misal 7500000 (bukan 7.5e6). */
const intText = (n: number) => (Number.isSafeInteger(n) ? String(n) : BigInt(Math.round(n)).toString());
const numText = (n: number) => (Number.isInteger(n) ? intText(n) : String(Number(n.toFixed(10))));

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function toDate(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const s = String(v).trim();
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return new Date(Number(compact[1]), Number(compact[2]) - 1, Number(compact[3]));
  if (/^\d+$/.test(s)) return null; // angka biasa bukan tanggal
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function date(v: unknown, filter: string): Date {
  const d = toDate(v);
  if (!d) throw new Error(`nilai "${text(v)}" bukan tanggal (|${filter})`);
  return d;
}

/** Format tanggal: YYYY YY MMMM MMM MM M DDDD DDD DD D HH mm ss. */
/**
 * Geser tanggal sekian hari dan/atau bulan. Bulan dan tahun tidak "meluap": 31 Januari + 1 bulan = 28/29 Februari
 * (bukan 3 Maret). Hasil YYYY-MM-DD, atau YYYY-MM-DD HH:mm:ss kalau nilainya punya jam (misal {{sekarang}}).
 */
function shiftDate(d: Date, by: { days?: number; months?: number }) {
  const months = by.months ?? 0;
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const out = new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), lastDay) + (by.days ?? 0), d.getHours(), d.getMinutes(), d.getSeconds());
  const hasTime = d.getHours() || d.getMinutes() || d.getSeconds();
  return dateText(out, hasTime ? "YYYY-MM-DD HH:mm:ss" : "YYYY-MM-DD");
}

export function dateText(d: Date, fmt: string) {
  const two = (n: number) => String(n).padStart(2, "0");
  const map: Record<string, string> = {
    YYYY: String(d.getFullYear()),
    YY: String(d.getFullYear()).slice(-2),
    MMMM: BULAN[d.getMonth()],
    MMM: BULAN[d.getMonth()].slice(0, 3),
    MM: two(d.getMonth() + 1),
    M: String(d.getMonth() + 1),
    DDDD: HARI[d.getDay()],
    DDD: HARI[d.getDay()].slice(0, 3),
    DD: two(d.getDate()),
    D: String(d.getDate()),
    HH: two(d.getHours()),
    mm: two(d.getMinutes()),
    ss: two(d.getSeconds()),
  };
  return fmt.replace(/YYYY|YY|MMMM|MMM|MM|M|DDDD|DDD|DD|D|HH|mm|ss/g, (k) => map[k]);
}

/** 75000 → "tujuh puluh lima ribu". */
export function terbilang(n: number): string {
  const satuan = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  const f = (x: number): string => {
    if (x < 12) return satuan[x];
    if (x < 20) return `${satuan[x - 10]} belas`;
    if (x < 100) return `${satuan[Math.floor(x / 10)]} puluh ${f(x % 10)}`.trim();
    if (x < 200) return `seratus ${f(x - 100)}`.trim();
    if (x < 1000) return `${satuan[Math.floor(x / 100)]} ratus ${f(x % 100)}`.trim();
    if (x < 2000) return `seribu ${f(x - 1000)}`.trim();
    const units: [number, string][] = [[1e12, "triliun"], [1e9, "miliar"], [1e6, "juta"], [1e3, "ribu"]];
    for (const [u, name] of units) if (x >= u) return `${f(Math.floor(x / u))} ${name} ${f(x % u)}`.trim();
    return "";
  };
  if (n === 0) return "nol";
  const whole = Math.floor(Math.abs(n));
  if (whole >= 1e15) throw new Error(`angka ${numText(n)} terlalu besar untuk |terbilang`);
  return (n < 0 ? "minus " : "") + f(whole);
}

function fixedWidth(v: unknown, n: number, name: string, padder: (s: string) => string) {
  const s = typeof v === "number" ? numText(v) : text(v);
  if (s.length > n) throw new Error(`nilai "${s}" panjangnya ${s.length}, lebih dari ${n} karakter (|${name}:${n})`);
  return padder(s);
}

const base64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

const int = (label: string, placeholder: string, min = 1, max = MAX_WIDTH): ArgSpec => ({ kind: "int", label, placeholder, min, max });

// ---------- katalog ----------

export const FORMAT_FILTERS: FilterDef[] = [
  // Angka
  { name: "desimal", group: "number", label: "Desimal tersirat", desc: "dikali 10^N lalu tanpa koma (nominal file bank)", arg: int("Jumlah desimal", "2", 0, 6), initial: "2",
    example: ["75000", "desimal:2", "7500000"], run: (v, a) => intText(Math.round(num(v, `desimal:${a}`) * 10 ** Number(a))) },
  { name: "bulat", group: "number", label: "Bulatkan", desc: "bulatkan ke N angka di belakang koma (N kosong = bilangan bulat)", arg: { ...int("Angka di belakang koma", "0", 0, 6), optional: true },
    example: ["1250.567", "bulat:2", "1250.57"], run: (v, a) => num(v, "bulat").toFixed(Number(a || 0)) },
  { name: "ribuan", group: "number", label: "Pemisah ribuan", desc: "id = 75.000 (bawaan), en = 75,000", arg: { kind: "text", label: "id / en", placeholder: "id", optional: true },
    example: ["1250000.5", "ribuan", "1.250.000,5"], run: (v, a) => new Intl.NumberFormat(a === "en" ? "en-US" : "id-ID", { maximumFractionDigits: 2 }).format(num(v, "ribuan")) },
  { name: "rupiah", group: "number", label: "Rupiah", desc: "format mata uang Rupiah tanpa sen", example: ["75000", "rupiah", "Rp 75.000"],
    run: (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(num(v, "rupiah")).replace(/\s/g, " ") },
  { name: "persen", group: "number", label: "Persen", desc: "0.125 → 12,5% (N = desimal maksimal, bawaan 2)", arg: { ...int("Desimal maksimal", "2", 0, 6), optional: true },
    example: ["0.125", "persen", "12,5%"], run: (v, a) => new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: Number(a ?? 2) }).format(num(v, "persen")).replace(/\s/g, "") },
  { name: "kali", group: "number", label: "Kali", desc: "nilai dikali X", arg: { kind: "number", label: "Pengali", placeholder: "100" }, initial: "100",
    example: ["750", "kali:100", "75000"], run: (v, a) => numText(num(v, "kali") * Number(a)) },
  { name: "bagi", group: "number", label: "Bagi", desc: "nilai dibagi X, misal sen → rupiah", arg: { kind: "number", label: "Pembagi", placeholder: "100" }, initial: "100",
    example: ["7500000", "bagi:100", "75000"], run: (v, a) => {
      if (Number(a) === 0) throw new Error("|bagi:0 tidak bisa (pembagi nol)");
      return numText(num(v, "bagi") / Number(a));
    } },
  { name: "tambah", group: "number", label: "Tambah", desc: "nilai ditambah X (boleh negatif)", arg: { kind: "number", label: "Penambah", placeholder: "1000" },
    example: ["75000", "tambah:2500", "77500"], run: (v, a) => numText(num(v, "tambah") + Number(a)) },
  { name: "mutlak", group: "number", label: "Tanpa minus", desc: "nilai mutlak (hapus tanda minus)", example: ["-75000", "mutlak", "75000"], run: (v) => numText(Math.abs(num(v, "mutlak"))) },
  { name: "terbilang", group: "number", label: "Terbilang", desc: "angka ditulis dengan kata (bagian bulat)", example: ["75000", "terbilang", "tujuh puluh lima ribu"], run: (v) => terbilang(num(v, "terbilang")) },

  // Teks
  { name: "besar", group: "text", label: "HURUF BESAR", desc: "semua huruf besar", example: ["Budi Santoso", "besar", "BUDI SANTOSO"], run: (v) => text(v).toUpperCase() },
  { name: "kecil", group: "text", label: "huruf kecil", desc: "semua huruf kecil", example: ["Budi Santoso", "kecil", "budi santoso"], run: (v) => text(v).toLowerCase() },
  { name: "judul", group: "text", label: "Huruf Awal Kata", desc: "huruf pertama setiap kata besar", example: ["BUDI santoso", "judul", "Budi Santoso"],
    run: (v) => text(v).toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) },
  { name: "kalimat", group: "text", label: "Huruf awal kalimat", desc: "hanya huruf pertama yang besar", example: ["TRANSFER BERHASIL", "kalimat", "Transfer berhasil"],
    run: (v) => { const s = text(v).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); } },
  { name: "rapikan", group: "text", label: "Rapikan spasi", desc: "hapus spasi di awal/akhir dan spasi ganda", example: ["  Budi   Santoso ", "rapikan", "Budi Santoso"], run: (v) => text(v).trim().replace(/\s+/g, " ") },
  { name: "tanpaspasi", group: "text", label: "Hapus semua spasi", desc: "semua spasi dihapus", example: ["1234 5678 90", "tanpaspasi", "1234567890"], run: (v) => text(v).replace(/\s+/g, "") },
  { name: "angkasaja", group: "text", label: "Ambil angka saja", desc: "buang semua selain angka 0–9", example: ["REK-123.456", "angkasaja", "123456"], run: (v) => text(v).replace(/\D/g, "") },
  { name: "hurufsaja", group: "text", label: "Ambil huruf saja", desc: "buang semua selain huruf dan spasi", example: ["Budi123!", "hurufsaja", "Budi"], run: (v) => text(v).replace(/[^\p{L}\s]/gu, "") },
  { name: "ganti", group: "text", label: "Ganti teks", desc: "ganti semua A menjadi B, tulis A=B (B boleh kosong)", arg: { kind: "text", label: "A=B", placeholder: "-=/" },
    example: ["2026-01-05", "ganti:-=/", "2026/01/05"], run: (v, a) => {
      const i = String(a).indexOf("=");
      if (i < 1) throw new Error(`|ganti:${a}: tulis teks lama=teks baru, misal |ganti:-=/`);
      return text(v).split(String(a).slice(0, i)).join(String(a).slice(i + 1));
    } },
  { name: "awalan", group: "text", label: "Tambah awalan", desc: "teks X di depan nilai", arg: { kind: "text", label: "Awalan", placeholder: "ID-" }, example: ["123", "awalan:ID-", "ID-123"], run: (v, a) => String(a) + text(v) },
  { name: "akhiran", group: "text", label: "Tambah akhiran", desc: "teks X di belakang nilai", arg: { kind: "text", label: "Akhiran", placeholder: ".00" }, example: ["75000", "akhiran:.00", "75000.00"], run: (v, a) => text(v) + String(a) },
  { name: "sensor", group: "text", label: "Sensor", desc: "ganti dengan * kecuali N karakter terakhir", arg: int("Karakter terakhir yang terlihat", "4", 0), initial: "4",
    example: ["1234567890", "sensor:4", "******7890"], run: (v, a) => { const s = text(v); const k = Math.min(Number(a), s.length); return "*".repeat(s.length - k) + s.slice(s.length - k); } },

  // Panjang & perataan
  { name: "pad", group: "length", label: "Panjang tetap, nol di kiri", desc: "isi nol di kiri sampai N karakter (minus tetap di depan); lebih panjang = gagal", arg: int("Panjang", "14"), initial: "14",
    example: ["75000", "pad:10", "0000075000"], run: (v, a) => fixedWidth(v, Number(a), "pad", (s) => (s.startsWith("-") ? "-" + s.slice(1).padStart(Number(a) - 1, "0") : s.padStart(Number(a), "0"))) },
  { name: "kanan", group: "length", label: "Panjang tetap, rata kiri", desc: "isi spasi di kanan sampai N karakter; lebih panjang = gagal", arg: int("Panjang", "30"), initial: "30",
    example: ["Budi", "kanan:6", "Budi␣␣"], run: (v, a) => fixedWidth(v, Number(a), "kanan", (s) => s.padEnd(Number(a), " ")) },
  { name: "kiri", group: "length", label: "Panjang tetap, rata kanan", desc: "isi spasi di kiri sampai N karakter; lebih panjang = gagal", arg: int("Panjang", "10"), initial: "10",
    example: ["Budi", "kiri:6", "␣␣Budi"], run: (v, a) => fixedWidth(v, Number(a), "kiri", (s) => s.padStart(Number(a), " ")) },
  { name: "potong", group: "length", label: "Ambil N karakter pertama", desc: "sisanya dibuang (taruh sebelum panjang tetap agar tidak gagal)", arg: int("Jumlah karakter", "10"), initial: "10",
    example: ["Budi Santoso", "potong:4", "Budi"], run: (v, a) => text(v).slice(0, Number(a)) },
  { name: "akhir", group: "length", label: "Ambil N karakter terakhir", desc: "misal 4 digit terakhir nomor rekening", arg: int("Jumlah karakter", "4"), initial: "4",
    example: ["1234567890", "akhir:4", "7890"], run: (v, a) => text(v).slice(-Number(a)) },

  // Tanggal & waktu
  { name: "tanggal", group: "date", label: "Format tanggal", desc: "YYYY YY · MMMM (Januari) MMM MM M · DDDD (Senin) DDD DD D · HH mm ss", arg: { kind: "text", label: "Format", placeholder: "DDMMYYYY" }, initial: "DDMMYYYY",
    example: ["2026-01-05", "tanggal:DD MMMM YYYY", "05 Januari 2026"], run: (v, a) => dateText(date(v, `tanggal:${a}`), String(a)) },
  { name: "tambahhari", group: "date", label: "Geser hari", desc: "tambah N hari (negatif = mundur)", arg: { kind: "number", label: "Jumlah hari", placeholder: "1" }, initial: "1",
    example: ["2026-01-31", "tambahhari:1", "2026-02-01"], run: (v, a) => shiftDate(date(v, "tambahhari"), { days: Math.trunc(Number(a)) }) },
  { name: "tambahminggu", group: "date", label: "Geser minggu", desc: "tambah N minggu = N × 7 hari (negatif = mundur)", arg: { kind: "number", label: "Jumlah minggu", placeholder: "1" }, initial: "1",
    example: ["2026-12-16", "tambahminggu:-2", "2026-12-02"], run: (v, a) => shiftDate(date(v, "tambahminggu"), { days: 7 * Math.trunc(Number(a)) }) },
  { name: "tambahbulan", group: "date", label: "Geser bulan", desc: "tambah N bulan (negatif = mundur); tanggal 29–31 jadi akhir bulan kalau bulan tujuannya lebih pendek", arg: { kind: "number", label: "Jumlah bulan", placeholder: "1" }, initial: "1",
    example: ["2026-01-31", "tambahbulan:1", "2026-02-28"], run: (v, a) => shiftDate(date(v, "tambahbulan"), { months: Math.trunc(Number(a)) }) },
  { name: "tambahtahun", group: "date", label: "Geser tahun", desc: "tambah N tahun (negatif = mundur); 29 Februari jadi 28 Februari di tahun biasa", arg: { kind: "number", label: "Jumlah tahun", placeholder: "1" }, initial: "1",
    example: ["2024-02-29", "tambahtahun:1", "2025-02-28"], run: (v, a) => shiftDate(date(v, "tambahtahun"), { months: 12 * Math.trunc(Number(a)) }) },

  // Kode
  { name: "base64", group: "code", label: "Base64", desc: "ubah teks ke Base64", example: ["qa:rahasia", "base64", "cWE6cmFoYXNpYQ=="], run: (v) => base64(text(v)) },
  { name: "url", group: "code", label: "Aman untuk URL", desc: "encode untuk dipakai di URL / query", example: ["Budi & Sari", "url", "Budi%20%26%20Sari"], run: (v) => encodeURIComponent(text(v)) },

  // Nilai kosong
  { name: "kosong", group: "empty", label: "Kalau kosong, isi dengan", desc: "nilai kosong diganti X (filter lain hanya berlaku untuk nilai yang ada isinya)", arg: { kind: "text", label: "Pengganti", placeholder: "-" }, initial: "-",
    example: ["", "kosong:-", "-"], run: (v) => v },
];

const BY_NAME = new Map(FORMAT_FILTERS.map((f) => [f.name, f]));
export const FILTER_NAMES = new Set(FORMAT_FILTERS.map((f) => f.name));
export const filterDef = (name: string) => BY_NAME.get(name);

/** Pesan kesalahan argumen satu langkah, atau null kalau benar. */
export function checkStep(s: FormatStep): string | null {
  const def = BY_NAME.get(s.name);
  if (!def) return `format "${s.name}" tidak dikenal`;
  const spec = def.arg;
  const a = s.arg === null ? "" : s.arg.trim();
  if (!spec) return null;
  if (a === "") return spec.optional ? null : `|${s.name}: isi ${spec.label.toLowerCase()}, misal |${s.name}:${spec.placeholder}`;
  if (spec.kind === "int") {
    const n = Number(a);
    if (!/^\d+$/.test(a) || n < (spec.min ?? 0) || n > (spec.max ?? MAX_WIDTH)) return `|${s.name}:${a}: tulis angka ${spec.min ?? 0}–${spec.max ?? MAX_WIDTH}`;
  }
  if (spec.kind === "number" && !/^-?\d+(\.\d+)?$/.test(a)) return `|${s.name}:${a}: tulis angka, misal |${s.name}:${spec.placeholder}`;
  if (s.name === "ribuan" && !["id", "en"].includes(a)) return `|ribuan:${a}: pilih |ribuan (75.000) atau |ribuan:en (75,000)`;
  if (s.name === "ganti" && a.indexOf("=") < 1) return `|ganti:${a}: tulis teks lama=teks baru, misal |ganti:-=/`;
  return null;
}

/** Urai bagian setelah | di dalam {{ }} ("desimal:2", "pad:14") menjadi langkah, beserta pesan kesalahan. */
export function parseFilters(parts: string[]): { steps: FormatStep[]; errors: string[] } {
  const steps: FormatStep[] = [];
  const errors: string[] = [];
  for (const raw of parts) {
    const part = raw.trim();
    const colon = part.indexOf(":");
    const name = (colon < 0 ? part : part.slice(0, colon)).trim().toLowerCase();
    const step = { name, arg: colon < 0 ? null : part.slice(colon + 1) };
    if (!BY_NAME.has(name)) {
      errors.push(`format "|${part}" tidak dikenal (lihat daftar format di bawah isian Pola)`);
      continue;
    }
    const problem = checkStep(step);
    if (problem) errors.push(problem);
    else steps.push(step);
  }
  return { steps, errors };
}

/** Format tersimpan → langkah. Mendukung format versi awal (isian tetap) dan versi langkah. */
export function formatSteps(fmt: ValueFormat | undefined): FormatStep[] {
  if (!fmt) return [];
  if (Array.isArray(fmt.steps)) return fmt.steps.filter((s) => BY_NAME.has(s.name));
  const steps: FormatStep[] = [];
  if (fmt.date?.trim()) steps.push({ name: "tanggal", arg: fmt.date.trim() });
  const dec = Number(fmt.decimals);
  if (dec > 0) steps.push({ name: "desimal", arg: String(Math.min(Math.floor(dec), 6)) });
  if (fmt.thousands) steps.push({ name: "ribuan", arg: fmt.thousands });
  if (fmt.letterCase === "upper") steps.push({ name: "besar", arg: null });
  if (fmt.letterCase === "lower") steps.push({ name: "kecil", arg: null });
  const width = Math.min(Math.floor(Number(fmt.width) || 0), MAX_WIDTH);
  if (width > 0) {
    if (fmt.overflow === "cut") steps.push({ name: "potong", arg: String(width) });
    const fill = fmt.fill || "zero";
    steps.push({ name: fill === "zero" ? "pad" : fill === "spaceRight" ? "kanan" : "kiri", arg: String(width) });
  }
  return steps;
}

/** Ringkasan langkah, misal "|desimal:2|pad:14" (sama dengan penulisan di dalam {{ }}). */
export const describeSteps = (steps: FormatStep[]) => steps.map((s) => `|${s.name}${s.arg !== null && s.arg !== "" ? `:${s.arg}` : ""}`).join("");

const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");

/**
 * Terapkan langkah format ke satu nilai. Melempar Error berbahasa Indonesia kalau gagal
 * (bukan angka/tanggal, lebih panjang dari panjang tetap, argumen salah).
 */
export function applyFormat(value: unknown, steps: FormatStep[]): unknown {
  if (!steps.length) return value;
  let v: unknown = value;
  let from = 0;
  if (isBlank(v)) {
    // nilai kosong hanya diubah oleh "kosong:X"; langkah sebelumnya dilewati
    const k = steps.findIndex((s) => s.name === "kosong");
    if (k < 0) return value;
    v = steps[k].arg ?? "";
    from = k + 1;
  }
  for (const s of steps.slice(from)) {
    if (s.name === "kosong") continue;
    const def = BY_NAME.get(s.name);
    if (!def) throw new Error(`format "${s.name}" tidak dikenal`);
    const problem = checkStep(s);
    if (problem) throw new Error(problem);
    v = def.run(v, s.arg === null || s.arg === "" ? null : s.arg);
  }
  return v;
}

/** Format untuk nilai apa pun: daftar → setiap item, tabel → setiap sel, lainnya → nilainya sendiri. */
export function applyFormatDeep(v: unknown, steps: FormatStep[]): unknown {
  if (!steps.length) return v;
  if (Array.isArray(v)) return v.map((x) => applyFormat(x, steps));
  if (v && typeof v === "object" && Array.isArray((v as { rows?: unknown }).rows) && Array.isArray((v as { columns?: unknown }).columns)) {
    const t = v as { columns: unknown[]; rows: unknown[][] };
    return { ...t, rows: t.rows.map((r) => r.map((x) => applyFormat(x, steps))) };
  }
  return applyFormat(v, steps);
}
