// Variabel run: disimpan oleh kartu (Skenario, Database, Baca File, …) dan dipakai
// di kartu mana pun dengan {{nama}} atau {{nama.properti}}.
//
// Jenis nilai: teks, angka, boolean, daftar (array), tabel ({columns, rows}),
// gaya tulisan (objek CSS) dan objek JSON.

import { applyFormatDeep, parseFilters } from '@/shared/format';
import { GENERATOR_NAMES, VAR_PATH, generatorValue, parseTokenContent, tokenHead } from '@/shared/pattern';

export { VAR_NAME } from '@/shared/validate';
// {{nama}}, {{tabel.kolom}}, {{daftar[0]}}, dengan format {{nama|desimal:2|pad:14}},
// dan pembuat nilai {{acak:13}}, {{urut}}, {{pilih:A|B}} (nilai baru di setiap tempat)
const ANY = /\{\{([^{}]+)\}\}/g;
const WHOLE = /^\s*\{\{([^{}]+)\}\}\s*$/;
const PATH_FILTERS = new RegExp(`^\\s*(${VAR_PATH})\\s*((?:\\|[^{}|]+)*)$`);
const NO_MATCH = Symbol('no-match');

/** Nilai satu isi {{ }}; NO_MATCH kalau bukan variabel atau pembuat nilai (dibiarkan apa adanya). */
function evalToken(vars, inner) {
  if (GENERATOR_NAMES.has(tokenHead(inner))) {
    const t = parseTokenContent(inner);
    if (typeof t === 'string') throw new Error(t);
    return generatorValue(t);
  }
  const m = inner.match(PATH_FILTERS);
  return m ? lookup(vars, m[1], m[2]) : NO_MATCH;
}

/** Nilai {{path|format…}}: ambil nilainya lalu terapkan format (daftar: setiap item). */
function lookup(vars, path, filters) {
  const v = getPath(vars, path);
  if (!filters || !filters.trim()) return v;
  const { steps, errors } = parseFilters(filters.split('|').slice(1));
  if (errors.length) throw new Error(`{{${path}${filters.trim()}}}: ${errors.join('; ')}`);
  try {
    return applyFormatDeep(v, steps);
  } catch (e) {
    throw new Error(`{{${path}${filters.trim()}}}: ${e.message}`);
  }
}

export const isTable = (v) => v && typeof v === 'object' && Array.isArray(v.columns) && Array.isArray(v.rows);

/** Posisi kolom tabel berdasarkan nama (huruf besar/kecil diabaikan), atau -1. */
// nama kolom kembar: yang terakhir yang dipakai
const columnOf = (table, name) => table.columns.findLastIndex((c) => String(c).toLowerCase() === String(name).toLowerCase());

/**
 * Ambil nilai lewat path: "gaya.color", "daftar[0]", "tabel.rows[1][2]", "tabel.length",
 * "tabel.kolom" (daftar nilai satu kolom), "tabel.kolom[0]" (nilai kolom di baris pertama).
 */
export function getPath(vars, path) {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.');
  const name = parts.shift();
  if (!(name in vars)) throw new Error(`variabel {{${name}}} belum ada (variabel yang tersedia: ${Object.keys(vars).join(', ') || '-'})`);
  let v = vars[name];
  for (const p of parts) {
    if (v === null || v === undefined) throw new Error(`{{${path}}}: "${p}" tidak bisa dibaca dari nilai kosong`);
    if (p === 'length' && (Array.isArray(v) || isTable(v))) v = isTable(v) ? v.rows.length : v.length;
    else if (isTable(v) && /^\d+$/.test(p)) v = v.rows[Number(p)];
    else if (isTable(v) && !(p in v) && columnOf(v, p) >= 0) {
      // {{tabel.kolom}} = daftar semua nilai di kolom itu, misal {{nasabah.nama}} → ["Budi", "Sari", …]
      const i = columnOf(v, p);
      v = v.rows.map((r) => r[i]);
    } else if (v && typeof v === 'object' && !Array.isArray(v) && !(p in v)) {
      // objek (mis. {{baris.username}} di kotak Ulangi): nama properti tidak peka huruf besar/kecil
      const k = Object.keys(v).find((key) => key.toLowerCase() === p.toLowerCase());
      v = k === undefined ? undefined : v[k];
    } else v = v[p];
  }
  if (v === undefined) {
    throw new Error(`{{${path}}} tidak ditemukan`);
  }
  return v;
}

/** Nilai apa pun → teks untuk disisipkan ke string. */
export function toText(v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(toText).join(', ');
  if (isTable(v)) return `[tabel ${v.rows.length} baris]`;
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Ganti semua {{...}} di dalam teks. */
export function interpolate(str, vars) {
  if (typeof str !== 'string' || !str.includes('{{')) return str;
  return str.replace(ANY, (m, inner) => {
    const v = evalToken(vars, inner);
    return v === NO_MATCH ? m : toText(v);
  });
}

/** Kalau teks hanya berisi satu {{var}}, kembalikan nilai aslinya (daftar/tabel tetap utuh). */
export function resolveValue(str, vars) {
  if (typeof str !== 'string') return str;
  const m = str.match(WHOLE);
  if (m) {
    const v = evalToken(vars, m[1]);
    if (v !== NO_MATCH) return v;
  }
  return interpolate(str, vars);
}

/** Interpolasi semua string di dalam objek/array (salinan baru). */
export function interpolateDeep(obj, vars) {
  if (typeof obj === 'string') return interpolate(obj, vars);
  if (Array.isArray(obj)) return obj.map((x) => interpolateDeep(x, vars));
  if (obj && typeof obj === 'object') return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, interpolateDeep(v, vars)]));
  return obj;
}

/** Ringkasan pendek untuk log dan panel variabel. */
export function preview(v, max = 120) {
  let s;
  if (isTable(v)) s = `tabel ${v.rows.length} baris × ${v.columns.length} kolom (${v.columns.join(', ')})`;
  else if (Array.isArray(v)) s = `daftar ${v.length}: ${v.slice(0, 8).map(toText).join(', ')}${v.length > 8 ? ', …' : ''}`;
  else if (v && typeof v === 'object') s = Object.entries(v).map(([k, x]) => `${k}=${toText(x)}`).join(' · ');
  else if (typeof v === 'string') s = `"${v}"`;
  else s = String(v);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
export const typeOf = (v) => (isTable(v) ? 'tabel' : Array.isArray(v) ? 'daftar' : v === null ? 'kosong' : typeof v === 'number' ? 'angka' : typeof v === 'boolean' ? 'boolean' : typeof v === 'object' ? 'objek' : 'teks');

/** Ambil nilai dari objek JSON lewat path seperti "data.items[0].total". */
export function jsonGet(obj, p) {
  let v = obj;
  for (const k of String(p || '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean)) {
    if (v === null || v === undefined || !(k in Object(v))) throw new Error(`path JSON "${p}" tidak ditemukan (berhenti di "${k}")`);
    v = v[k];
  }
  return v;
}

// ---------- angka ----------
/**
 * Ambil angka dari teks seperti "Rp 1.250.000", "1,234.56", "12.500", "-3,5 %".
 * format: 'auto' | 'id' (1.234,56) | 'en' (1,234.56)
 */
export function toNumber(v, format = 'auto') {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean' || v === null || v === undefined) return NaN;
  const raw = String(v);
  let s = raw.replace(/[^\d.,-]/g, '');
  const neg = /^\s*-|\(\s*[\d.,]+\s*\)/.test(raw) || s.startsWith('-');
  s = s.replace(/-/g, '');
  if (!/\d/.test(s)) return NaN;
  let fmt = format;
  if (fmt === 'auto') {
    const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
    if (dots && commas) fmt = s.lastIndexOf(',') > s.lastIndexOf('.') ? 'id' : 'en';
    else if (dots > 1) fmt = 'id';
    else if (commas > 1) fmt = 'en';
    else if (commas === 1) fmt = /,\d{3}$/.test(s) && !/rp|idr/i.test(raw) ? 'en' : 'id';
    else if (dots === 1) fmt = /\.\d{3}$/.test(s) && /rp|idr/i.test(raw) ? 'id' : 'en';
    else fmt = 'en';
  }
  s = fmt === 'id' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = Number(s);
  return neg ? -n : n;
}
export const isPlainNumber = (v) => typeof v === 'number' || (typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v));
