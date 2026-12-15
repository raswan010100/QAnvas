// Tebak pengaturan kolom Generate File dari contoh file (tombol "Ambil kolom dari file").
// Dari nama kolom dan contoh nilainya: nomor urut, ID berawalan tetap, angka, tanggal, pilihan berulang,
// nama/email/telepon, atau teks. Hasilnya kolom biasa yang masih bisa diubah.
import type { GenColumn } from "./types";

/** Format tanggal yang dikenali (urutan = prioritas kalau sebuah nilai cocok dengan beberapa format). */
export const INFER_DATE_FORMATS = ["YYYY-MM-DD", "DD/MM/YYYY", "DD-MM-YYYY", "MM/DD/YYYY", "YYYYMMDD", "DDMMYYYY"];

const DATE_RE: Record<string, RegExp> = {
  "YYYY-MM-DD": /^(\d{4})-(\d{2})-(\d{2})$/,
  "DD/MM/YYYY": /^(\d{2})\/(\d{2})\/(\d{4})$/,
  "DD-MM-YYYY": /^(\d{2})-(\d{2})-(\d{4})$/,
  "MM/DD/YYYY": /^(\d{2})\/(\d{2})\/(\d{4})$/,
  "YYYYMMDD": /^(\d{4})(\d{2})(\d{2})$/,
  "DDMMYYYY": /^(\d{2})(\d{2})(\d{4})$/,
};

/** "YYYY-MM-DD" kalau nilai ini tanggal yang sah dalam format fmt, selain itu null. */
function isoDate(value: string, fmt: string): string | null {
  const m = value.match(DATE_RE[fmt]);
  if (!m) return null;
  const order = fmt.replace(/[^YMD]/g, "").replace(/(.)\1+/g, "$1"); // "YMD", "DMY", "MDY"
  const part = (c: string) => m[order.indexOf(c) + 1];
  const [y, mo, d] = [Number(part("Y")), Number(part("M")), Number(part("D"))];
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1) return null; // misal 31/02
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const NAME_HINTS: [RegExp, string][] = [
  [/e-?mail/i, "email"],
  [/(^|[^a-z])(telp|telepon|phone|hp|handphone|no_?hp|mobile)([^a-z]|$)/i, "phone"],
  [/alamat|address/i, "address"],
  [/kota|city/i, "city"],
  [/perusahaan|company|pt\b/i, "company"],
  [/user ?name|^user$/i, "username"],
  [/nama.*depan|first.?name/i, "firstName"],
  [/nama|name|debitur|nasabah|pemilik/i, "name"],
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECIMAL = /^-?\d+([.,]\d+)?$/;

/** Awalan yang sama di semua nilai. */
function commonPrefix(values: string[]) {
  let p = values[0] ?? "";
  for (const v of values) while (!v.startsWith(p)) p = p.slice(0, -1);
  return p;
}

/** Nilai aman untuk {{pilih:…}} / daftar dipisah koma. */
const safeOption = (v: string) => !/[{}|,\n]/.test(v) && v.length <= 60;

/**
 * Pengaturan kolom untuk satu kolom file. values = contoh nilai dari file (boleh kosong).
 * Kalau tidak ada yang cocok, kolom jadi "Teks / pola" dengan pilihan acak dari contoh nilainya.
 */
export function inferColumn(name: string, raw: unknown[]): GenColumn {
  const values = raw.map((v) => String(v ?? "").trim()).filter((v) => v !== "");
  const col = (c: Omit<GenColumn, "name">): GenColumn => ({ name, ...c });
  if (!values.length) return col({ kind: "pattern", value: "" });
  const distinct = [...new Set(values)];
  if (distinct.length === 1) return col({ kind: "pattern", value: distinct[0].replace(/[{}]/g, "") });

  // tanggal: format pertama yang cocok untuk semua nilai
  for (const fmt of INFER_DATE_FORMATS) {
    const iso = values.map((v) => isoDate(v, fmt));
    if (iso.every(Boolean)) {
      const sorted = (iso as string[]).sort();
      return col({ kind: "date", from: sorted[0], to: sorted[sorted.length - 1], format: fmt });
    }
  }

  // angka bulat
  if (values.every((v) => /^-?\d+$/.test(v))) {
    const lengths = new Set(values.map((v) => v.length));
    const leadingZero = values.some((v) => v.length > 1 && v.startsWith("0"));
    // nomor identitas (rekening, NIK, nomor aplikasi): panjang tetap atau diawali nol → teks, bukan angka
    if (leadingZero || (lengths.size === 1 && values[0].length >= 8)) {
      const len = Math.max(...values.map((v) => v.length));
      const prefix = lengths.size === 1 ? commonPrefix(values).slice(0, Math.max(0, len - 4)) : "";
      return col({ kind: "pattern", value: `${prefix}{{acak:${len - prefix.length}}}` });
    }
    const nums = values.map(Number);
    if (nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)) return col({ kind: "seq", start: nums[0], step: 1 });
    if (distinct.length <= 6 && values.length >= distinct.length * 2) return col({ kind: "list", value: distinct.join(", ") });
    return col({ kind: "number", min: Math.min(...nums), max: Math.max(...nums), dec: 0 });
  }

  // angka desimal (titik atau koma)
  if (values.every((v) => DECIMAL.test(v))) {
    const nums = values.map((v) => Number(v.replace(",", ".")));
    const dec = Math.min(6, Math.max(...values.map((v) => (v.split(/[.,]/)[1] ?? "").length)));
    // file memakai koma desimal (8,5): hasilnya juga pakai koma
    const comma = values.some((v) => v.includes(",")) && !values.some((v) => v.includes("."));
    return col({ kind: "number", min: Math.min(...nums), max: Math.max(...nums), dec, ...(comma ? { fmt: { steps: [{ name: "ganti", arg: ".=," }] } } : {}) });
  }

  // ID berawalan tetap dengan angka di belakang, misal TRX0001, APP-2026-00012
  const idParts = values.map((v) => v.match(/^(.*?)(\d+)$/));
  if (idParts.every(Boolean)) {
    const prefixes = new Set(idParts.map((m) => m![1]));
    if (prefixes.size === 1) {
      const prefix = idParts[0]![1].replace(/[{}]/g, "");
      const digits = idParts.map((m) => m![2]);
      const len = Math.max(...digits.map((d) => d.length));
      const nums = digits.map(Number);
      const sequential = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
      return col({ kind: "pattern", value: `${prefix}{{${sequential ? "urut" : "acak"}:${len}}}` });
    }
  }

  // isi khas: email, UUID
  if (values.every((v) => EMAIL.test(v))) return col({ kind: "fake", fake: "email" });
  if (values.every((v) => UUID.test(v))) return col({ kind: "fake", fake: "uuid" });

  // sedikit nilai yang berulang (status, jenis kelamin, cabang) → pilih dari daftar
  if (distinct.length <= 6 && values.length >= distinct.length * 2 && distinct.every(safeOption)) {
    return col({ kind: "list", value: distinct.join(", ") });
  }

  // dari nama kolom: nama orang, telepon, alamat, …
  for (const [re, fake] of NAME_HINTS) if (re.test(name)) return col({ kind: "fake", fake });

  // teks lain: pilih acak dari contoh nilainya
  const options = distinct.filter(safeOption).slice(0, 10);
  if (options.length >= 2) return col({ kind: "pattern", value: `{{pilih:${options.join("|")}}}` });
  return col({ kind: "fake", fake: "word" });
}
