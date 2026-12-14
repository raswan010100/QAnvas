// Mengubah nilai variabel (hasil Database, Skenario, Baca File, Hit API, …) menjadi tabel
// baris × kolom, supaya kartu Generate File bisa mengambil datanya baris per baris.
// Dipakai server (saat run) dan UI (daftar kolom + pratinjau).

export interface RowTable {
  columns: string[];
  rows: unknown[][];
  /** true kalau asalnya daftar biasa (satu kolom bernama "nilai") */
  list: boolean;
}

/** Nama kolom untuk variabel berjenis daftar biasa, misal hasil "Satu kolom (daftar)". */
export const LIST_COLUMN = "nilai";

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Tabel dari nilai variabel, atau null kalau nilainya bukan daftar/tabel.
 * - tabel {columns, rows} (Database "Seluruh tabel", Skenario "Ambil tabel") → apa adanya
 * - daftar objek [{a:1,b:2}, …] (misal JSON dari Hit API) → kolom = nama properti
 * - daftar biasa ["x","y"] → satu kolom "nilai"
 */
export function toRowTable(value: unknown): RowTable | null {
  if (isObject(value) && Array.isArray(value.columns) && Array.isArray(value.rows)) {
    return { columns: value.columns.map(String), rows: value.rows.map((r) => (Array.isArray(r) ? r : [r])), list: false };
  }
  if (!Array.isArray(value)) return null;
  if (value.length && value.every(isObject)) {
    const columns: string[] = [];
    for (const item of value) for (const k of Object.keys(item)) if (!columns.includes(k)) columns.push(k);
    return { columns, rows: value.map((item) => columns.map((k) => (item as Record<string, unknown>)[k])), list: false };
  }
  return { columns: [LIST_COLUMN], rows: value.map((v) => [v]), list: true };
}

/**
 * Posisi kolom (huruf besar/kecil diabaikan). Kolom kosong boleh kalau tabelnya hanya punya satu kolom.
 * Kalau ada beberapa kolom bernama sama, yang terakhir yang dipakai.
 */
export function columnIndex(table: RowTable, name: string | undefined, label: string): number {
  const want = String(name ?? "").trim();
  if (!want) {
    if (table.columns.length === 1) return 0;
    throw new Error(`${label}: pilih kolom yang diambil (kolom yang ada: ${table.columns.join(", ")})`);
  }
  const i = table.columns.findLastIndex((c) => c.toLowerCase() === want.toLowerCase());
  if (i < 0) throw new Error(`${label}: kolom "${want}" tidak ada (kolom yang ada: ${table.columns.join(", ") || "-"})`);
  return i;
}
