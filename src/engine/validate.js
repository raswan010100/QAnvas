// Validasi isi kartu sebelum dijalankan (logika sama dengan di UI).
import { DB_TYPES, CHECKS, CHECK_NEEDS_VALUE, CHECK_NUMERIC, isReadOnlySql } from './db.js';
import { READ_MODES } from './nodes/readfile.js';
import { OPS, NO_RIGHT } from './nodes/verify.js';
import { VAR_NAME } from './vars.js';

const hasVar = (v) => /\{\{/.test(String(v ?? ''));

export const ACTIONS = {
  open: 'Buka URL',
  click: 'Klik',
  type: 'Isi teks',
  assertVisible: 'Pastikan terlihat',
  assertText: 'Pastikan teks',
  wait: 'Tunggu (ms)',
  get: 'Ambil nilai',
  style: 'Ambil gaya tulisan',
  table: 'Ambil tabel',
  download: 'Klik & download',
};
export const GET_PROPS = {
  text: 'Teks', value: 'Nilai input', attr: 'Atribut', count: 'Jumlah elemen',
  visible: 'Terlihat?', enabled: 'Aktif?', checked: 'Tercentang?', expr: 'Hasil ekspresi XPath',
};
export const NEEDS_VAR = ['get', 'style', 'table'];
export const NEEDS_XPATH = ['click', 'type', 'assertVisible', 'assertText', 'get', 'style', 'table', 'download'];
export const NEEDS_VALUE = { open: 'URL', type: 'Teks', assertText: 'Teks yang diharapkan', wait: 'Durasi ms' };

export function problems(node) {
  const d = node.data || {};
  const p = [];
  if (node.type === 'upload') {
    if (d.source === 'local' && !d.fileId) p.push('file belum diunggah');
    if (d.source === 'url' && !d.fileUrl) p.push('URL file kosong');
    if (!d.host) p.push('host kosong');
    if (!d.username) p.push('username kosong');
    if (!d.password) p.push('password kosong');
  }
  if (node.type === 'download') {
    if (d.protocol === 'http') {
      if (!/^https?:\/\//.test(d.host || '') && !hasVar(d.host)) p.push('URL file harus diawali http:// atau https://');
    } else {
      if (!d.host) p.push('host kosong');
      if (!d.remoteFile) p.push('path file di server kosong');
      if (!d.username) p.push('username kosong');
      if (!d.password) p.push('password kosong');
    }
    if (d.dest === 'folder' && !d.localPath) p.push('folder tujuan kosong');
  }
  if (node.type === 'generate') {
    if (!['csv', 'xlsx', 'pdf'].includes(d.format)) p.push('format harus csv, xlsx, atau pdf');
    if (d.mode === 'manual') {
      if (!String(d.manual || '').trim()) p.push('data manual kosong');
    } else {
      const cols = d.columns || [];
      const rows = Number(d.rows);
      if (!cols.length) p.push('belum ada kolom');
      if (!(rows >= 1 && rows <= 100000)) p.push('jumlah baris harus 1–100000');
      const pct = Number(d.badPct || 0);
      if (!(pct >= 0 && pct <= 100)) p.push('data negatif harus 0–100%');
      cols.forEach((c, i) => {
        const n = `kolom ${i + 1}`;
        if (!String(c.name || '').trim()) p.push(`nama ${n} kosong`);
        if (c.kind === 'list' && !String(c.value || '').split(',').some((s) => s.trim())) p.push(`daftar pilihan ${n} kosong`);
        if (c.kind === 'pattern' && !c.value) p.push(`pola ${n} kosong`);
        if (c.kind === 'number' && Number(c.min) > Number(c.max)) p.push(`${n}: min lebih besar dari max`);
        if (c.kind === 'date' && ((c.from && isNaN(new Date(c.from))) || (c.to && isNaN(new Date(c.to))))) p.push(`${n}: tanggal tidak valid`);
      });
      const names = cols.map((c) => String(c.name || '').trim()).filter(Boolean);
      if (new Set(names).size !== names.length) p.push('ada nama kolom yang sama');
    }
    if (d.dest === 'folder' && !d.localPath) p.push('folder tujuan kosong');
  }
  if (node.type === 'database') {
    if (!DB_TYPES[d.dbType]) p.push('jenis database tidak dikenal');
    if (d.dbType === 'sqlite') {
      if (!d.file) p.push('path file SQLite kosong');
    } else {
      if (!d.host) p.push('host kosong');
      if (!d.username) p.push('username kosong');
    }
    const qs = (d.queries || []).filter((q) => String(q.sql || '').trim());
    if (!qs.length) p.push('belum ada query');
    (d.queries || []).forEach((q, i) => {
      if (!String(q.sql || '').trim()) return;
      if (d.readOnly && !hasVar(q.sql) && !isReadOnlySql(q.sql)) p.push(`query ${i + 1} bukan SELECT (mode hanya baca)`);
      if (q.check && !CHECKS[q.check]) p.push(`cek query ${i + 1} tidak dikenal`);
      if (CHECK_NEEDS_VALUE.includes(q.check) && String(q.expect ?? '') === '') p.push(`nilai cek query ${i + 1} kosong`);
      if (CHECK_NUMERIC.includes(q.check) && String(q.expect ?? '') !== '' && !hasVar(q.expect) && isNaN(Number(q.expect))) p.push(`nilai cek query ${i + 1} harus angka`);
      if (q.saveVar && !VAR_NAME.test(q.saveVar)) p.push(`nama variabel query ${i + 1} tidak valid`);
    });
    if ((d.saveAs === 'csv' || d.saveAs === 'xlsx') && d.dest === 'folder' && !d.localPath) p.push('folder tujuan kosong');
  }
  if (node.type === 'readfile') {
    if (d.source === 'path' && !d.path) p.push('path file kosong');
    const xs = d.extracts || [];
    if (!xs.length) p.push('belum ada nilai yang diambil');
    xs.forEach((x, i) => {
      const n = `ambil nilai ${i + 1}`;
      if (!VAR_NAME.test(x.var || '')) p.push(`nama variabel ${n} ${x.var ? 'tidak valid' : 'kosong'}`);
      if (!READ_MODES[x.mode]) p.push(`mode ${n} tidak dikenal`);
      if (x.mode === 'lookup' && (!x.findColumn || String(x.findValue ?? '') === '')) p.push(`${n}: kolom dan nilai yang dicari wajib diisi`);
      if (x.mode === 'after' && !x.label) p.push(`${n}: label kosong`);
      if (x.mode === 'regex' && !x.pattern) p.push(`${n}: pola kosong`);
      if (x.mode === 'contains' && !x.text) p.push(`${n}: teks kosong`);
      if (x.mode === 'json' && !x.jsonPath) p.push(`${n}: path JSON kosong`);
    });
  }
  if (node.type === 'verify') {
    const cs = (d.conditions || []).filter((c) => String(c.left || '').trim());
    if (!cs.length) p.push('belum ada kondisi');
    (d.conditions || []).forEach((c, i) => {
      if (!String(c.left || '').trim()) return;
      if (!OPS[c.op]) p.push(`operator kondisi ${i + 1} tidak dikenal`);
      else if (!NO_RIGHT.includes(c.op) && String(c.right ?? '') === '') p.push(`nilai kanan kondisi ${i + 1} kosong`);
    });
  }
  if (node.type === 'scenario') {
    if (!d.url) p.push('URL kosong');
    (d.steps || []).forEach((s, i) => {
      if (!ACTIONS[s.action]) p.push(`aksi langkah ${i + 1} tidak dikenal`);
      if (NEEDS_XPATH.includes(s.action) && !s.xpath) p.push(`XPath langkah ${i + 1} kosong`);
      if (NEEDS_VALUE[s.action] && !s.value) p.push(`${NEEDS_VALUE[s.action]} langkah ${i + 1} kosong`);
      if (NEEDS_VAR.includes(s.action) && !VAR_NAME.test(s.var || '')) p.push(`nama variabel langkah ${i + 1} ${s.var ? 'tidak valid' : 'kosong'}`);
      if (s.action === 'download' && s.var && !VAR_NAME.test(s.var)) p.push(`nama variabel langkah ${i + 1} tidak valid`);
      if (s.action === 'get' && s.prop === 'attr' && !s.attr) p.push(`nama atribut langkah ${i + 1} kosong`);
    });
  }
  return p;
}
