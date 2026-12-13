// Token untuk kolom jenis "Pola" di kartu Generate File, misalnya "L00003{acak:13}".
// File ini hanya mengurai dan memvalidasi; nilai acaknya dibuat di server/engine/datagen.js.

import { FILTER_NAMES, applyFormat, describeSteps, parseFilters, type FormatStep } from "./format";

export const MAX_TOKEN_LENGTH = 100;

/**
 * Daftar token untuk bantuan di UI dan README.
 * insert = teks yang disisipkan saat token diklik; example = contoh pola dan hasilnya.
 */
export const PATTERN_TOKENS: { token: string; desc: string; insert: string; example: [string, string] }[] = [
  { token: "{acak:N}", desc: "N digit angka acak", insert: "{acak:4}", example: ["{acak:4}", "0471"] },
  { token: "{huruf:N}", desc: "N huruf besar acak", insert: "{huruf:3}", example: ["{huruf:3}", "QKD"] },
  { token: "{kecil:N}", desc: "N huruf kecil acak", insert: "{kecil:3}", example: ["{kecil:3}", "mxa"] },
  { token: "{alnum:N}", desc: "N huruf besar + angka acak", insert: "{alnum:6}", example: ["{alnum:6}", "7KQ2ZD"] },
  { token: "{hex:N}", desc: "N karakter heksadesimal (0–9, a–f)", insert: "{hex:8}", example: ["{hex:8}", "9f3a0c1e"] },
  { token: "{urut:N}", desc: "nomor urut baris, diisi nol sampai N digit", insert: "{urut:5}", example: ["{urut:5}", "00001, 00002, …"] },
  { token: "{urut}", desc: "nomor urut baris tanpa nol di depan", insert: "{urut}", example: ["{urut}", "1, 2, 3, …"] },
  { token: "{angka:min-max}", desc: "angka acak dalam rentang min sampai max", insert: "{angka:1-31}", example: ["{angka:1-31}", "17"] },
  { token: "{pilih:A|B|C}", desc: "salah satu pilihan, dipisah tanda |", insert: "{pilih:A|B}", example: ["{pilih:L|P}", "P"] },
  { token: "{tahun} {bulan} {hari}", desc: "tanggal hari ini", insert: "{tahun}{bulan}{hari}", example: ["{tahun}-{bulan}", "2026-12"] },
  { token: "{nama kolom}", desc: "nilai kolom lain (yang posisinya di atas) di baris yang sama", insert: "", example: ["{id}", "1001"] },
  { token: "{variabel.kolom}", desc: "nilai kolom dari variabel daftar/tabel (misal hasil kartu Database) di baris yang sama", insert: "", example: ["{nasabah.nama}", "Budi"] },
];

export type PatternToken = (
  | { type: "text"; value: string }
  | { type: "digits" | "upper" | "lower" | "alnum" | "hex"; length: number }
  | { type: "seq"; pad: number }
  | { type: "range"; min: number; max: number }
  | { type: "pick"; options: string[] }
  | { type: "year" | "month" | "day" }
  | { type: "column"; name: string }
  | { type: "varcol"; name: string; column: string }
) & {
  /** format setelah tanda |, misal {nasabah.saldo|desimal:2|pad:14} */
  fmt?: FormatStep[];
};

const LENGTH_TYPES = { acak: "digits", huruf: "upper", kecil: "lower", alnum: "alnum", hex: "hex" } as const;
const DATE_TYPES = { tahun: "year", bulan: "month", hari: "day" } as const;
/** {variabel.kolom}: nama variabel (aturan sama dengan VAR_NAME) + nama kolom */
const VAR_COLUMN = /^([A-Za-z_][A-Za-z0-9_]*)\.(.+)$/;

/**
 * Pisahkan token dari formatnya: "nasabah.saldo|desimal:2|pad:14" → ["nasabah.saldo", ["desimal:2", "pad:14"]].
 * {pilih:A|B} memakai | untuk pilihan, jadi di sana hanya bagian paling belakang yang berupa nama format
 * (misal {pilih:a|b|besar}) yang dianggap format.
 */
function splitFilters(raw: string): [string, string[]] {
  const parts = raw.split("|");
  if (!parts[0].trim().startsWith("pilih:")) return [parts[0], parts.slice(1)];
  let k = parts.length;
  while (k > 1 && FILTER_NAMES.has(parts[k - 1].trim().split(":")[0].toLowerCase())) k--;
  return [parts.slice(0, k).join("|"), parts.slice(k)];
}

/** Nama variabel yang dirujuk lewat {variabel.kolom} di dalam pola. */
export function patternVars(tokens: PatternToken[]): string[] {
  return [...new Set(tokens.flatMap((t) => (t.type === "varcol" ? [t.name] : [])))];
}

/** Urai satu isi kurung kurawal. Mengembalikan token, atau pesan error (string). */
function parseToken(raw: string, columns: string[]): Exclude<PatternToken, { type: "text" }> | string {
  const key = raw.trim();
  const colon = key.indexOf(":");
  const name = (colon < 0 ? key : key.slice(0, colon)).trim();
  const arg = colon < 0 ? null : key.slice(colon + 1).trim();

  if (name in LENGTH_TYPES) {
    const n = Number(arg);
    if (arg === null || !/^\d+$/.test(arg) || n < 1 || n > MAX_TOKEN_LENGTH) return `{${key}}: panjang harus angka 1–${MAX_TOKEN_LENGTH}, misal {${name}:6}`;
    return { type: LENGTH_TYPES[name as keyof typeof LENGTH_TYPES], length: n };
  }
  if (name === "urut") {
    if (arg === null) return { type: "seq", pad: 0 };
    const n = Number(arg);
    if (!/^\d+$/.test(arg) || n < 1 || n > 20) return `{${key}}: jumlah digit harus 1–20, misal {urut:5}`;
    return { type: "seq", pad: n };
  }
  if (name === "angka") {
    const m = arg?.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
    if (!m) return `{${key}}: tulis rentang min-max, misal {angka:1-31}`;
    const min = Number(m[1]), max = Number(m[2]);
    if (min > max) return `{${key}}: min lebih besar dari max`;
    return { type: "range", min, max };
  }
  if (name === "pilih") {
    const options = (arg ?? "").split("|").map((s) => s.trim()).filter((s) => s !== "");
    if (!options.length) return `{${key}}: tulis pilihan dipisah |, misal {pilih:A|B|C}`;
    return { type: "pick", options };
  }
  if (name in DATE_TYPES && arg === null) return { type: DATE_TYPES[name as keyof typeof DATE_TYPES] };
  if (columns.includes(key)) return { type: "column", name: key };
  const v = key.match(VAR_COLUMN);
  if (v) return { type: "varcol", name: v[1], column: v[2].trim() };
  return `{${key}}: token tidak dikenal (atau kolom "${key}" tidak ada sebelum kolom ini)`;
}

/**
 * Urai pola menjadi daftar token.
 * columns = nama kolom yang posisinya sebelum kolom ini (boleh dirujuk dengan {nama}).
 */
export function parsePattern(pattern: string, columns: string[] = []): { tokens: PatternToken[]; errors: string[] } {
  const tokens: PatternToken[] = [];
  const errors: string[] = [];
  const re = /\{([^{}]+)\}/g;
  let last = 0;
  for (const m of String(pattern || "").matchAll(re)) {
    if (m.index > last) tokens.push({ type: "text", value: pattern.slice(last, m.index) });
    const [head, filterParts] = splitFilters(m[1]);
    const t = parseToken(head, columns);
    if (typeof t === "string") errors.push(t);
    else if (filterParts.length) {
      const { steps, errors: fe } = parseFilters(filterParts);
      fe.forEach((e) => errors.push(`{${m[1]}}: ${e}`));
      tokens.push({ ...t, fmt: steps });
    } else tokens.push(t);
    last = m.index + m[0].length;
  }
  if (last < pattern.length) tokens.push({ type: "text", value: pattern.slice(last) });
  return { tokens, errors };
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
      if (t.type === "column" || t.type === "varcol") {
        return `‹${t.type === "column" ? t.name : `${t.name}.${t.column}`}${describeSteps(t.fmt ?? [])}›`;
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
        default: return "";
  }
}
