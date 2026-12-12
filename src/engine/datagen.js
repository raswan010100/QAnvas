// Pembuat data untuk kartu "Generate File".
// Dipakai saat run dan untuk pratinjau di UI, jadi hasilnya selalu sama untuk seed yang sama.
import { Faker, id_ID, en, base } from '@faker-js/faker';

export const KINDS = {
  fixed: 'Teks tetap',
  seq: 'Urutan',
  pattern: 'Pola',
  fake: 'Data acak realistis',
  number: 'Angka acak',
  date: 'Tanggal acak',
  list: 'Pilih dari daftar',
};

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

export const DATE_FORMATS = ['YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY', 'MM/DD/YYYY'];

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
  const delim = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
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

  for (let r = 0; r < count; r++) {
    const rec = {};
    const row = cols.map((c) => {
      let v;
      switch (c.kind) {
        case 'fixed':
          v = c.value ?? '';
          break;
        case 'seq':
          v = (Number(c.start) || 0) + r * (Number(c.step) || 1);
          break;
        case 'pattern':
          v = String(c.value || '').replace(/\{([^}]+)\}/g, (m, key) => {
            const k = key.trim();
            if (k === 'urut') return r + 1;
            if (k === 'tahun') return now.getFullYear();
            if (k === 'bulan') return pad(now.getMonth() + 1);
            if (k === 'hari') return pad(now.getDate());
            const acak = k.match(/^acak:(\d+)$/);
            if (acak) return f.string.numeric({ length: Math.min(Number(acak[1]) || 1, 30), allowLeadingZeros: true });
            return k in rec ? rec[k] : m; // {NamaKolom} = nilai kolom sebelumnya di baris yang sama
          });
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
