// Isi {{ }}: variabel, kolom, dan pembuat nilai seperti {{acak:13}}, misalnya "L00003{{acak:13}}".
// Satu sintaks untuk semua kartu. Di Generate File nilainya dibuat per baris (server/engine/datagen.js);
// di kartu lain lewat server/engine/vars.js.

import { FILTER_NAMES, applyFormat, describeSteps, parseFilters, type FormatStep } from "./format";

export const MAX_TOKEN_LENGTH = 100;

/**
 * Daftar isi {{ }} untuk bantuan di UI dan README.
 * insert = teks yang disisipkan saat diklik; example = contoh dan hasilnya.
 */
export const PATTERN_TOKENS: { token: string; desc: string; insert: string; example: [string, string] }[] = [
  { token: "{{acak:N}}", desc: "N digit angka acak (tanpa :N = 6 digit)", insert: "{{acak:4}}", example: ["{{acak:4}}", "0471"] },
  { token: "{{huruf:N}}", desc: "N huruf besar acak", insert: "{{huruf:3}}", example: ["{{huruf:3}}", "QKD"] },
  { token: "{{kecil:N}}", desc: "N huruf kecil acak", insert: "{{kecil:3}}", example: ["{{kecil:3}}", "mxa"] },
  { token: "{{alnum:N}}", desc: "N huruf besar + angka acak", insert: "{{alnum:6}}", example: ["{{alnum:6}}", "7KQ2ZD"] },
  { token: "{{hex:N}}", desc: "N karakter heksadesimal (0–9, a–f)", insert: "{{hex:8}}", example: ["{{hex:8}}", "9f3a0c1e"] },
  { token: "{{urut:N}}", desc: "nomor urut baris, diisi nol sampai N digit", insert: "{{urut:5}}", example: ["{{urut:5}}", "00001, 00002, …"] },
  { token: "{{urut}}", desc: "nomor urut baris tanpa nol di depan", insert: "{{urut}}", example: ["{{urut}}", "1, 2, 3, …"] },
  { token: "{{angka:min-max}}", desc: "angka acak dalam rentang min sampai max", insert: "{{angka:1-31}}", example: ["{{angka:1-31}}", "17"] },
  { token: "{{pilih:A|B|C}}", desc: "salah satu pilihan, dipisah tanda |", insert: "{{pilih:A|B}}", example: ["{{pilih:L|P}}", "P"] },
  { token: "{{tahun}} {{bulan}} {{hari}}", desc: "tanggal hari ini (tahun 4 digit, bulan dan tanggal 2 digit)", insert: "{{tahun}}{{bulan}}{{hari}}", example: ["{{tahun}}-{{bulan}}-{{hari}}", "2026-12-14"] },
  { token: "{{jam}} {{menit}} {{detik}}", desc: "waktu sekarang (masing-masing 2 digit, jam 00–23)", insert: "{{jam}}{{menit}}{{detik}}", example: ["{{jam}}:{{menit}}:{{detik}}", "21:05:09"] },
  { token: "{{nama kolom}}", desc: "nilai kolom lain (yang posisinya di atas) di baris yang sama", insert: "", example: ["{{id}}", "1001"] },
  { token: "{{variabel}}", desc: "nilai variabel (sama di setiap baris)", insert: "", example: ["{{kode_bank}}", "014"] },
  { token: "{{variabel.kolom}}", desc: "nilai kolom dari variabel tabel/daftar (misal hasil kartu Database) di baris yang sama", insert: "", example: ["{{nasabah.nama}}", "Budi"] },
];

export type PatternToken = (
  | { type: "text"; value: string }
  | { type: "digits" | "upper" | "lower" | "alnum" | "hex"; length: number }
  | { type: "seq"; pad: number }
  | { type: "range"; min: number; max: number }
  | { type: "pick"; options: string[] }
  | { type: "year" | "month" | "day" | "hour" | "minute" | "second" }
  | { type: "column"; name: string }
  | { type: "varcol"; name: string; column: string }
  | { type: "var"; path: string }
) & {
  /** format setelah tanda |, misal {{nasabah.saldo|desimal:2|pad:14}} */
  fmt?: FormatStep[];
};

const LENGTH_TYPES = { acak: "digits", huruf: "upper", kecil: "lower", alnum: "alnum", hex: "hex" } as const;
const DATE_TYPES = { tahun: "year", bulan: "month", hari: "day", jam: "hour", menit: "minute", detik: "second" } as const;
/** Nama pembuat nilai: tidak boleh dipakai sebagai nama variabel. */
export const GENERATOR_NAMES: ReadonlySet<string> = new Set([...Object.keys(LENGTH_TYPES), "urut", "angka", "pilih"]);
/** Path variabel: nama, nama.properti, daftar[0], tabel.kolom[1] … */
/** Nama properti / kolom setelah titik: boleh berisi spasi dan tanda hubung di tengah (judul kolom file, misal "Nomor Aplikasi"). */
const SEGMENT = "[A-Za-z0-9_](?:[A-Za-z0-9_ \\-]*[A-Za-z0-9_])?";
export const VAR_PATH = `[A-Za-z_][A-Za-z0-9_]*(?:\\.${SEGMENT}|\\[\\d+\\])*`;
const PATH_RE = new RegExp(`^${VAR_PATH}$`);
/** {{variabel.kolom}} dengan kolom berupa nama biasa (bukan [0] dan bukan properti bertingkat) */
const VAR_COLUMN = new RegExp(`^([A-Za-z_][A-Za-z0-9_]*)\\.(${SEGMENT})$`);

/**
 * Pisahkan isi {{ }} dari formatnya: "nasabah.saldo|desimal:2|pad:14" → ["nasabah.saldo", ["desimal:2", "pad:14"]].
 * {{pilih:A|B}} memakai | untuk pilihan, jadi di sana hanya bagian paling belakang yang berupa nama format
 * (misal {{pilih:a|b|besar}}) yang dianggap format.
 */
function splitFilters(raw: string): [string, string[]] {
  const parts = raw.split("|");
  if (!parts[0].trim().startsWith("pilih:")) return [parts[0], parts.slice(1)];
  let k = parts.length;
  while (k > 1 && FILTER_NAMES.has(parts[k - 1].trim().split(":")[0].toLowerCase())) k--;
  return [parts.slice(0, k).join("|"), parts.slice(k)];
}

/** Nama variabel yang dirujuk lewat {{variabel.kolom}} di dalam pola. */
export function patternVars(tokens: PatternToken[]): string[] {
  return [...new Set(tokens.flatMap((t) => (t.type === "varcol" ? [t.name] : [])))];
}

/** Urai isi satu {{ }} (tanpa format). Mengembalikan token, atau pesan error (string). */
function parseToken(raw: string, columns: string[]): Exclude<PatternToken, { type: "text" }> | string {
  const key = raw.trim();
  const colon = key.indexOf(":");
  const name = (colon < 0 ? key : key.slice(0, colon)).trim();
  const arg = colon < 0 ? null : key.slice(colon + 1).trim();
  const show = `{{${key}}}`;

  if (name in LENGTH_TYPES) {
    if (arg === null && name === "acak") return { type: "digits", length: 6 };
    const n = Number(arg);
    if (arg === null || !/^\d+$/.test(arg) || n < 1 || n > MAX_TOKEN_LENGTH) return `${show}: panjang harus angka 1–${MAX_TOKEN_LENGTH}, misal {{${name}:6}}`;
    return { type: LENGTH_TYPES[name as keyof typeof LENGTH_TYPES], length: n };
  }
  if (name === "urut") {
    if (arg === null) return { type: "seq", pad: 0 };
    const n = Number(arg);
    if (!/^\d+$/.test(arg) || n < 1 || n > 20) return `${show}: jumlah digit harus 1–20, misal {{urut:5}}`;
    return { type: "seq", pad: n };
  }
  if (name === "angka") {
    const m = arg?.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
    if (!m) return `${show}: tulis rentang min-max, misal {{angka:1-31}}`;
    const min = Number(m[1]), max = Number(m[2]);
    if (min > max) return `${show}: min lebih besar dari max`;
    return { type: "range", min, max };
  }
  if (name === "pilih") {
    const options = (arg ?? "").split("|").map((s) => s.trim()).filter((s) => s !== "");
    if (!options.length) return `${show}: tulis pilihan dipisah |, misal {{pilih:A|B|C}}`;
    return { type: "pick", options };
  }
  if (name in DATE_TYPES && arg === null) return { type: DATE_TYPES[name as keyof typeof DATE_TYPES] };
  // kolom file ini (di atas kolom ini) didahulukan dari variabel bernama sama
  if (columns.includes(key)) return { type: "column", name: key };
  if (arg !== null) return `${show}: "${name}" bukan pembuat nilai yang dikenal (acak, huruf, kecil, alnum, hex, urut, angka, pilih)`;
  const v = key.match(VAR_COLUMN);
  if (v) return { type: "varcol", name: v[1], column: v[2] };
  if (PATH_RE.test(key)) return { type: "var", path: key };
  // salah ketik nama kolom (huruf besar/kecil atau spasi berbeda)
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, " ").trim();
  const similar = columns.find((c) => norm(c) === norm(key));
  if (similar) return `${show}: maksud Anda {{${similar}}}? Nama kolom harus ditulis sama persis`;
  return `${show}: isi tidak dikenal (tulis nama variabel, nama kolom di atas, atau pembuat nilai seperti {{acak:6}})`;
}

/** Urai isi satu {{ }} lengkap dengan formatnya, misal "nasabah.saldo|desimal:2". */
export function parseTokenContent(inner: string, columns: string[] = []): Exclude<PatternToken, { type: "text" }> | string {
  const [head, filterParts] = splitFilters(inner);
  const t = parseToken(head, columns);
  if (typeof t === "string" || !filterParts.length) return t;
  const { steps, errors } = parseFilters(filterParts);
  if (errors.length) return `{{${inner.trim()}}}: ${errors.join("; ")}`;
  return { ...t, fmt: steps };
}

/** Nama di depan isi {{ }} (sebelum : atau |), untuk mengenali pembuat nilai. */
export const tokenHead = (inner: string) => inner.trim().split(/[|:]/)[0].trim();

/**
 * Urai teks menjadi daftar token. Semua {{ }} dibaca di sini; kurung tunggal { } adalah teks biasa.
 * columns = nama kolom yang posisinya sebelum kolom ini (boleh dirujuk dengan {{nama}}).
 */
export function parsePattern(pattern: string, columns: string[] = []): { tokens: PatternToken[]; errors: string[] } {
  const tokens: PatternToken[] = [];
  const errors: string[] = [];
  const text = String(pattern || "");
  let last = 0;
  for (const m of text.matchAll(/\{\{([^{}]+)\}\}/g)) {
    if (m.index > last) tokens.push({ type: "text", value: text.slice(last, m.index) });
    const t = parseTokenContent(m[1], columns);
    if (typeof t === "string") errors.push(t);
    else tokens.push(t);
    last = m.index + m[0].length;
  }
  if (last < text.length) tokens.push({ type: "text", value: text.slice(last) });
  return { tokens, errors };
}

/** Ubah pola lama ({acak:13}, {nama}) ke bentuk baru ({{acak:13}}, {{nama}}); {{ }} yang sudah ada dibiarkan. */
export function upgradePattern(old: string): string {
  return String(old ?? "").replace(/\{\{[^{}]*\}\}|\{([^{}]+)\}/g, (m, inner) => (inner === undefined ? m : `{{${inner}}}`));
}

/** Nilai satu pembuat nilai di luar Generate File (acak biasa; {{urut}} = 1), sudah diformat. */
export function generatorValue(t: PatternToken): string {
  const raw = sampleRaw(t, 0, new Date());
  return t.fmt?.length ? String(applyFormat(raw, t.fmt)) : raw;
}

// ---------- contoh hasil untuk UI (acak biasa, bukan seed) ----------
const pick = (chars: string, n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
const DIGITS = "0123456789", UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", LOWER = "abcdefghijklmnopqrstuvwxyz";

/** Satu contoh nilai dari pola, untuk ditampilkan di form. Rujukan kolom ditampilkan sebagai ‹nama›. */
export function samplePattern(tokens: PatternToken[], row = 0): string {
  const now = new Date();
  return tokens
    .map((t) => {
      // rujukan kolom/variabel belum punya nilai di form: tampilkan namanya beserta formatnya
      if (t.type === "column" || t.type === "varcol" || t.type === "var") {
        const label = t.type === "column" ? t.name : t.type === "var" ? t.path : `${t.name}.${t.column}`;
        return `‹${label}${describeSteps(t.fmt ?? [])}›`;
      }
      const raw = sampleRaw(t, row, now);
      if (!t.fmt?.length) return raw;
      try {
        return String(applyFormat(raw, t.fmt));
      } catch (e) {
        return `‹${(e as Error).message}›`;
      }
    })
    .join("");
}

function sampleRaw(t: PatternToken, row: number, now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  switch (t.type) {
        case "text": return t.value;
        case "digits": return pick(DIGITS, t.length);
        case "upper": return pick(UPPER, t.length);
        case "lower": return pick(LOWER, t.length);
        case "alnum": return pick(UPPER + DIGITS, t.length);
        case "hex": return pick("0123456789abcdef", t.length);
        case "seq": return String(row + 1).padStart(t.pad, "0");
        case "range": return String(t.min + Math.floor(Math.random() * (t.max - t.min + 1)));
        case "pick": return t.options[Math.floor(Math.random() * t.options.length)];
        case "year": return String(now.getFullYear());
        case "month": return two(now.getMonth() + 1);
        case "day": return two(now.getDate());
        case "hour": return two(now.getHours());
        case "minute": return two(now.getMinutes());
        case "second": return two(now.getSeconds());
        default: return "";
  }
}
