// Pembuat data untuk kartu "Generate File".
// Dipakai saat run dan untuk pratinjau di UI, jadi hasilnya selalu sama untuk seed yang sama.
import { Faker, id_ID, en, base } from '@faker-js/faker';
import { DATE_FORMATS } from '@/shared/constants';
import { parsePattern } from '@/shared/pattern';
import { columnIndex, toRowTable } from '@/shared/table';
import { applyFormat, formatSteps } from '@/shared/format';
import { typeOf } from './vars.js';

// Pembuat nilai untuk jenis "Data acak realistis" (labelnya ada di shared/constants FAKE_TYPES)
export const FAKES = {
  name: ['Nama lengkap', (f) => f.person.fullName()],
  firstName: ['Nama depan', (f) => f.person.firstName()],
  email: ['Email', (f) => f.internet.email().toLowerCase()],
  phone: ['No. telepon', (f) => f.phone.number()],
  address: ['Alamat', (f) => f.location.streetAddress()],
  city: ['Kota', (f) => f.location.city()],
  company: ['Perusahaan', (f) => f.company.name()],
  username: ['Username', (f) => f.internet.username().toLowerCase()],
  uuid: ['UUID', (f) => f.string.uuid()],
  word: ['Kata', (f) => f.lorem.word()],
  sentence: ['Kalimat', (f) => f.lorem.sentence()],
};

// Nilai rusak untuk menguji validasi import di aplikasi
const BAD_VALUES = [
  '',
  '   ',
  'bukan-email@',
  '-999',
  'abc123!@#',
  'x'.repeat(300),
  `'";<script>alert(1)</script>`,
  'Ñandú 😀 中文',
  'NULL',
  '9999-99-99',
];

const pad = (n) => String(n).padStart(2, '0');
function formatDate(d, fmt) {
  const Y = d.getFullYear(), M = pad(d.getMonth() + 1), D = pad(d.getDate());
  return fmt.replace('YYYY', Y).replace('MM', M).replace('DD', D);
}

/** Isi satu nilai dari token pola (lihat shared/pattern.ts). */
function renderPattern(tokens, { f, row, now, rec, fromVar }) {
  return tokens
    .map((t) => {
      const raw = tokenValue(t, { f, row, now, rec, fromVar });
      return toText(t.fmt?.length && !isPlaceholder(raw) ? applyFormat(raw, t.fmt) : raw);
    })
    .join('');
}

/** Contoh ‹nama.kolom #1› di pratinjau (variabel belum ada): tidak ikut diformat. */
const isPlaceholder = (v) => typeof v === 'string' && v.startsWith('‹') && v.endsWith('›');

/** Nilai mentah satu token (sebelum format). */
function tokenValue(t, { f, row, now, rec, fromVar }) {
  switch (t.type) {
    case 'text': return t.value;
    case 'digits': return f.string.numeric({ length: t.length, allowLeadingZeros: true });
    case 'upper': return f.string.alpha({ length: t.length, casing: 'upper' });
    case 'lower': return f.string.alpha({ length: t.length, casing: 'lower' });
    case 'alnum': return f.string.alphanumeric({ length: t.length, casing: 'upper' });
    case 'hex': return f.string.hexadecimal({ length: t.length, casing: 'lower', prefix: '' });
    case 'seq': return String(row + 1).padStart(t.pad, '0');
    case 'range': return String(f.number.int({ min: t.min, max: t.max }));
    case 'pick': return f.helpers.arrayElement(t.options);
    case 'year': return String(now.getFullYear());
    case 'month': return pad(now.getMonth() + 1);
    case 'day': return pad(now.getDate());
    case 'column': return rec[t.name];
    case 'varcol': return fromVar(t.name, t.idx, row, t.column);
    default: return '';
  }
}

/** Nilai apa pun → teks di file. Tanggal dari database ditulis YYYY-MM-DD (plus jam kalau ada). */
const toText = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    const d = `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    return v.getHours() || v.getMinutes() || v.getSeconds() ? `${d} ${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}` : d;
  }
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};

/** Ubah teks seed jadi angka. Seed kosong = acak, tapi tetap dicatat agar bisa diulang. */
export function seedNumber(seed) {
  if (seed === '' || seed === undefined || seed === null) return Math.floor(Math.random() * 1e9);
  if (/^\d+$/.test(String(seed))) return Number(seed);
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Parse teks tempelan dari Excel (tab) atau CSV (koma / titik koma). Baris pertama = header. */
export function parseManual(text) {
  const rows = parseDelimited(text);
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows.shift().map((h, i) => h.trim() || `Kolom ${i + 1}`);
  return { headers, rows: rows.map((r) => headers.map((_, i) => r[i] ?? '')) };
}

/** Parse CSV/TSV mentah (pemisah dideteksi otomatis) → array baris. */
export function parseDelimited(text) {
  const src = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  if (!src.trim()) return [];
  const first = src.split('\n')[0];
  // pemisah = karakter yang paling sering muncul di baris pertama (koma kalau seri)
  const count = (c) => first.split(c).length - 1;
  const delim = ['\t', '|', ';', ','].reduce((best, c) => (count(c) > count(best) ? c : best), ',');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/**
 * Ambil daftar/tabel dari variabel yang dipakai kolom "Dari variabel", token {variabel.kolom},
 * dan pilihan "Ikuti data variabel".
 * placeholders = untuk pratinjau: variabel yang belum ada diganti contoh ‹nama.kolom #1›.
 */
function loadSources(names, vars, placeholders, notes) {
  const sources = {};
  for (const name of names) {
    if (vars && Object.prototype.hasOwnProperty.call(vars, name)) {
      const table = toRowTable(vars[name]);
      if (!table) {
        throw new Error(
          `Variabel {{${name}}} berisi ${typeOf(vars[name])}, bukan daftar atau tabel. ` +
            `Untuk nilai yang sama di semua baris, pakai jenis "Teks tetap" dengan {{${name}}}.`,
        );
      }
      sources[name] = table;
    } else if (placeholders) {
      sources[name] = null;
      notes.push(`{{${name}}} belum ada isinya. Jalankan workflow sekali supaya pratinjau memakai data aslinya.`);
    } else {
      const have = Object.keys(vars || {});
      throw new Error(
        `Variabel {{${name}}} belum ada. Pastikan kartu yang membuatnya tersambung sebelum kartu ini ` +
          `(variabel yang ada: ${have.join(', ') || '-'})`,
      );
    }
  }
  return sources;
}

/**
 * Hasilkan data dari pengaturan kartu.
 * @param {any} d  data kartu Generate File
 * @param {{limit?: number, vars?: Record<string, unknown>, counts?: Record<string, number>, placeholders?: boolean}} [opts]
 *   vars = variabel run (atau contoh dari run terakhir untuk pratinjau);
 *   counts = jumlah baris asli tiap variabel (pratinjau hanya menerima contohnya)
 * @returns {{headers:string[], rows:any[][], seed:number, badRows:number[], sources:{name:string,count:number|null}[], notes:string[]}}
 */
export function generateData(d, { limit, vars, counts, placeholders = false } = {}) {
  const seed = seedNumber(d.seed);
  if (d.mode === 'manual') {
    const { headers, rows } = parseManual(d.manual);
    return { headers, rows: limit ? rows.slice(0, limit) : rows, seed, badRows: [], sources: [], notes: [] };
  }

  const f = new Faker({ locale: [id_ID, en, base] });
  f.seed(seed);
  // pengacak terpisah untuk data negatif, supaya isi data tetap sama walau persentasenya diubah
  const fb = new Faker({ locale: [base] });
  fb.seed(seed + 1);
  const cols = d.columns || [];
  const now = new Date();
  const badPct = Math.max(0, Math.min(Number(d.badPct) || 0, 100));
  const rows = [];
  const badRows = [];
  const notes = [];

  // pola diurai sekali per kolom; kolom boleh merujuk kolom sebelumnya dengan {nama}
  const patterns = cols.map((c, i) => {
    if (c.kind !== 'pattern') return null;
    const { tokens, errors } = parsePattern(String(c.value || ''), cols.slice(0, i).map((x) => x.name));
    if (errors.length) throw new Error(`Pola kolom "${c.name}": ${errors.join('; ')}`);
    return tokens;
  });

  // ---- data dari variabel ----
  const byVar = d.rowsMode === 'var';
  const names = new Set();
  cols.forEach((c, i) => {
    if (c.kind === 'var') names.add(String(c.varName || '').trim());
    patterns[i]?.forEach((t) => t.type === 'varcol' && names.add(t.name));
  });
  if (byVar) names.add(String(d.rowsFrom || '').trim());
  const sources = loadSources([...names], vars, placeholders, notes);
  const lengthOf = (name) => counts?.[name] ?? sources[name]?.rows.length ?? null;

  // posisi kolom dicari sekali di awal, supaya salah ketik langsung ketahuan
  const varIdx = cols.map((c) => (c.kind === 'var' && sources[c.varName] ? columnIndex(sources[c.varName], c.varColumn, `Kolom "${c.name}"`) : -1));
  patterns.forEach((tokens, i) => {
    if (!tokens) return;
    patterns[i] = tokens.map((t) =>
      t.type === 'varcol' ? { ...t, idx: sources[t.name] ? columnIndex(sources[t.name], t.column, `Pola kolom "${cols[i].name}" {${t.name}.${t.column}}`) : -1 } : t,
    );
  });

  let total;
  if (byVar) total = Math.min(lengthOf(d.rowsFrom) ?? limit ?? 8, 100000);
  else total = Math.max(1, Math.min(Number(d.rows) || 1, 100000));
  const count = limit ? Math.min(limit, total) : total;

  const whenShort = d.whenShort || 'blank';
  for (const name of names) {
    const len = lengthOf(name);
    if (len === null || len >= total) continue;
    if (whenShort === 'fail') {
      throw new Error(
        `Variabel {{${name}}} hanya punya ${len} baris, padahal file butuh ${total} baris. ` +
          `Ubah pilihan "Jika data variabel kurang", atau samakan jumlah barisnya.`,
      );
    }
    notes.push(
      `{{${name}}} hanya punya ${len} baris; baris ${len + 1}–${total} ` +
        (whenShort === 'repeat' && len ? 'memakai ulang datanya dari baris pertama.' : 'dikosongkan untuk kolom dari variabel ini.'),
    );
  }

  /** Nilai baris ke-r dari variabel; kalau datanya kurang, ikuti pilihan whenShort. */
  const fromVar = (name, idx, r, column) => {
    const t = sources[name];
    if (!t) return `‹${column ? `${name}.${column}` : name} #${r + 1}›`;
    const len = t.rows.length;
    let at = r;
    if (r >= len) {
      if (whenShort !== 'repeat' || !len) return '';
      at = r % len;
    }
    const v = t.rows[at]?.[idx];
    return v === null || v === undefined ? '' : v;
  };

  // format kolom (panel "Format nilai"); kolom Pola memakai format di dalam tokennya
  const fmts = cols.map((c) => (c.kind === 'pattern' ? [] : formatSteps(c.fmt)));

  for (let r = 0; r < count; r++) {
    const rec = {};
    const row = cols.map((c, ci) => {
      let v;
      try {
      switch (c.kind) {
        case 'fixed':
          v = c.value ?? '';
          break;
        case 'seq':
          v = (Number(c.start) || 0) + r * (Number(c.step) || 1);
          break;
        case 'pattern':
          v = renderPattern(patterns[ci], { f, row: r, now, rec, fromVar });
          break;
        case 'fake':
          v = (FAKES[c.fake] || FAKES.name)[1](f);
          break;
        case 'number': {
          const min = Number(c.min) || 0, max = Number(c.max ?? 100);
          const dec = Math.max(0, Math.min(Number(c.dec) || 0, 6));
          v = f.number.float({ min: Math.min(min, max), max: Math.max(min, max), fractionDigits: dec });
          break;
        }
        case 'date': {
          const from = new Date(c.from || `${now.getFullYear()}-01-01`);
          const to = new Date(c.to || `${now.getFullYear()}-12-31`);
          v = formatDate(f.date.between({ from: Math.min(from, to), to: Math.max(from, to) }), c.format || DATE_FORMATS[0]);
          break;
        }
        case 'var':
          v = fromVar(c.varName, varIdx[ci], r, c.varColumn);
          break;
        case 'list': {
          const items = String(c.value || '').split(',').map((s) => s.trim()).filter(Boolean);
          v = items.length ? f.helpers.arrayElement(items) : '';
          break;
        }
        default:
          v = '';
      }
      if (fmts[ci].length && !isPlaceholder(v)) v = applyFormat(v, fmts[ci]);
      } catch (e) {
        throw new Error(`Kolom "${c.name}" baris ${r + 1}: ${e.message}`);
      }
      // tanggal/objek dari variabel ditulis sebagai teks; angka dibiarkan angka (penting untuk XLSX)
      if (v !== null && typeof v === 'object') v = toText(v);
      rec[c.name] = v;
      return v;
    });
    const roll = fb.number.float({ min: 0, max: 100 });
    const badCol = fb.number.int({ min: 0, max: Math.max(cols.length - 1, 0) });
    const badVal = fb.helpers.arrayElement(BAD_VALUES);
    if (badPct && cols.length && roll < badPct) {
      row[badCol] = badVal;
      badRows.push(r + 1);
    }
    rows.push(row);
  }
  const used = [...names].map((name) => ({ name, count: lengthOf(name) }));
  return { headers: cols.map((c) => c.name), rows, seed, badRows, sources: used, notes };
}
