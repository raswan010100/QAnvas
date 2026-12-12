// Token untuk kolom jenis "Pola" di kartu Generate File, misalnya "L00003{acak:13}".
// File ini hanya mengurai dan memvalidasi; nilai acaknya dibuat di server/engine/datagen.js.

export const MAX_TOKEN_LENGTH = 100;

/** Daftar token untuk bantuan di UI dan README. */
export const PATTERN_TOKENS: { token: string; desc: string; example: string }[] = [
  { token: "{acak:N}", desc: "N digit angka acak", example: "{acak:4} → 0471" },
  { token: "{huruf:N}", desc: "N huruf besar acak", example: "{huruf:3} → QKD" },
  { token: "{kecil:N}", desc: "N huruf kecil acak", example: "{kecil:3} → mxa" },
  { token: "{alnum:N}", desc: "N huruf besar + angka acak", example: "{alnum:6} → 7KQ2ZD" },
  { token: "{hex:N}", desc: "N karakter heksadesimal", example: "{hex:8} → 9f3a0c1e" },
  { token: "{urut}", desc: "nomor urut baris", example: "1, 2, 3, …" },
  { token: "{urut:N}", desc: "nomor urut diisi nol sampai N digit", example: "{urut:5} → 00001" },
  { token: "{angka:min-max}", desc: "angka acak dalam rentang", example: "{angka:1-31} → 17" },
  { token: "{pilih:A|B|C}", desc: "salah satu pilihan", example: "{pilih:L|P} → P" },
  { token: "{tahun} {bulan} {hari}", desc: "tanggal hari ini", example: "2026, 12, 07" },
  { token: "{nama kolom}", desc: "nilai kolom sebelumnya di baris yang sama", example: "{id} → 1001" },
];

export type PatternToken =
  | { type: "text"; value: string }
  | { type: "digits" | "upper" | "lower" | "alnum" | "hex"; length: number }
  | { type: "seq"; pad: number }
  | { type: "range"; min: number; max: number }
  | { type: "pick"; options: string[] }
  | { type: "year" | "month" | "day" }
  | { type: "column"; name: string };

const LENGTH_TYPES = { acak: "digits", huruf: "upper", kecil: "lower", alnum: "alnum", hex: "hex" } as const;
const DATE_TYPES = { tahun: "year", bulan: "month", hari: "day" } as const;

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
    const t = parseToken(m[1], columns);
    if (typeof t === "string") errors.push(t);
    else tokens.push(t);
    last = m.index + m[0].length;
  }
  if (last < pattern.length) tokens.push({ type: "text", value: pattern.slice(last) });
  return { tokens, errors };
}
