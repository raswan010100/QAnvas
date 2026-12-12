// Pembuat data untuk kartu "Generate File".
// Dipakai saat run dan untuk pratinjau di UI, jadi hasilnya selalu sama untuk seed yang sama.
import { Faker, id_ID, en, base } from '@faker-js/faker';
import { DATE_FORMATS } from '@/shared/constants';
import { parsePattern } from '@/shared/pattern';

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
function renderPattern(tokens, { f, row, now, rec }) {
  return tokens
    .map((t) => {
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
        case 'column': return toText(rec[t.name]);
        default: return '';
      }
    })
    .join('');
}
const toText = (v) => (v === null || v === undefined ? '' : String(v));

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
 * Hasilkan data dari pengaturan kartu.
 * @returns {{headers:string[], rows:any[][], seed:number, badRows:number[]}}
 */
export function generateData(d, { limit } = {}) {
  const seed = seedNumber(d.seed);
  if (d.mode === 'manual') {
    const { headers, rows } = parseManual(d.manual);
    return { headers, rows: limit ? rows.slice(0, limit) : rows, seed, badRows: [] };
  }

  const f = new Faker({ locale: [id_ID, en, base] });
  f.seed(seed);
  // pengacak terpisah untuk data negatif, supaya isi data tetap sama walau persentasenya diubah
  const fb = new Faker({ locale: [base] });
  fb.seed(seed + 1);
  const cols = d.columns || [];
  const total = Math.max(1, Math.min(Number(d.rows) || 1, 100000));
  const count = limit ? Math.min(limit, total) : total;
  const now = new Date();
  const badPct = Math.max(0, Math.min(Number(d.badPct) || 0, 100));
  const rows = [];
  const badRows = [];

  // pola diurai sekali per kolom; kolom boleh merujuk kolom sebelumnya dengan {nama}
  const patterns = cols.map((c, i) => {
    if (c.kind !== 'pattern') return null;
    const { tokens, errors } = parsePattern(String(c.value || ''), cols.slice(0, i).map((x) => x.name));
    if (errors.length) throw new Error(`Pola kolom "${c.name}": ${errors.join('; ')}`);
    return tokens;
  });

  for (let r = 0; r < count; r++) {
    const rec = {};
    const row = cols.map((c, ci) => {
      let v;
      switch (c.kind) {
        case 'fixed':
          v = c.value ?? '';
          break;
        case 'seq':
          v = (Number(c.start) || 0) + r * (Number(c.step) || 1);
          break;
        case 'pattern':
          v = renderPattern(patterns[ci], { f, row: r, now, rec });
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
        case 'list': {
          const items = String(c.value || '').split(',').map((s) => s.trim()).filter(Boolean);
          v = items.length ? f.helpers.arrayElement(items) : '';
          break;
        }
        default:
          v = '';
      }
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
  return { headers: cols.map((c) => c.name), rows, seed, badRows };
}
