// Kartu "Baca File": ambil nilai dari file (CSV, XLSX, PDF, teks, JSON) ke variabel.
// Sumber: file terakhir dari kartu sebelumnya (Download / Generate / Database / Skenario download)
// atau path file di komputer yang menjalankan QA Flow.
import fs from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { parseDelimited } from '../datagen.js';
import { toNumber, toText } from '../vars.js';

export const READ_MODES = {
  rows: 'Jumlah baris',
  cell: 'Nilai sel',
  lookup: 'Cari baris lalu ambil kolom',
  agg: 'Hitung kolom (SUM/MIN/MAX/…)',
  column: 'Satu kolom (daftar)',
  table: 'Seluruh tabel',
  after: 'Teks setelah label',
  regex: 'Pola (regex)',
  contains: 'Mengandung teks (ya/tidak)',
  json: 'Path JSON',
  text: 'Seluruh isi teks',
  name: 'Nama file',
  size: 'Ukuran file (byte)',
};
export const AGG_FNS = { sum: 'SUM', avg: 'Rata-rata', min: 'MIN', max: 'MAX', count: 'Jumlah terisi', unique: 'Jumlah unik' };
export const TABLE_MODES = ['rows', 'cell', 'lookup', 'agg', 'column', 'table'];

const letters = (n) => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

function cellValue(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if ('result' in v) return cellValue(v.result);
    if (v.text !== undefined) return cellValue(v.text);
    if (v.error) return String(v.error);
    return JSON.stringify(v);
  }
  return v;
}

function toTable(rows, header) {
  const width = Math.max(0, ...rows.map((r) => r.length));
  const pad = (r) => Array.from({ length: width }, (_, i) => r[i] ?? '');
  if (header) {
    const [h = [], ...rest] = rows;
    return { columns: pad(h).map((c, i) => String(c).trim() || `Kolom ${i + 1}`), rows: rest.map(pad) };
  }
  return { columns: Array.from({ length: width }, (_, i) => letters(i)), rows: rows.map(pad) };
}

/** Baca file → { table?, text, json? } */
async function load(file, d) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.xlsx' || ext === '.xlsm') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file);
    const ws = d.sheet ? wb.getWorksheet(d.sheet) : wb.worksheets[0];
    if (!ws) throw new Error(`sheet "${d.sheet}" tidak ada (sheet: ${wb.worksheets.map((w) => w.name).join(', ')})`);
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => rows.push(row.values.slice(1).map(cellValue)));
    const table = toTable(rows, d.header !== false);
    return { table, text: rows.map((r) => r.map(toText).join('\t')).join('\n') };
  }
  if (ext === '.pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(await fs.readFile(file)));
    const { text } = await extractText(pdf, { mergePages: true });
    return { text };
  }
  const raw = (await fs.readFile(file, 'utf8')).replace(/^﻿/, '');
  if (ext === '.json') return { text: raw, json: JSON.parse(raw) };
  if (['.csv', '.tsv'].includes(ext)) return { table: toTable(parseDelimited(raw), d.header !== false), text: raw };
  return { text: raw };
}

function colIndex(t, ref) {
  const r = String(ref ?? '').trim();
  if (!r) return 0;
  const byName = t.columns.findIndex((c) => c.toLowerCase() === r.toLowerCase());
  if (byName >= 0) return byName;
  if (/^\d+$/.test(r)) return Number(r) - 1;
  if (/^[A-Za-z]{1,3}$/.test(r)) return [...r.toUpperCase()].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  throw new Error(`kolom "${r}" tidak ada (kolom: ${t.columns.join(', ')})`);
}
function checkCol(t, i, ref) {
  if (i < 0 || i >= t.columns.length) throw new Error(`kolom "${ref}" di luar tabel (ada ${t.columns.length} kolom: ${t.columns.join(', ')})`);
  return i;
}
function rowIndex(t, ref) {
  const r = String(ref ?? '1').trim().toLowerCase();
  const i = r === 'terakhir' || r === 'last' || r === '-1' ? t.rows.length - 1 : Number(r) - 1;
  if (!(i >= 0 && i < t.rows.length)) throw new Error(`baris ${ref} tidak ada (tabel punya ${t.rows.length} baris data)`);
  return i;
}
const num = (v) => (typeof v === 'number' ? v : toNumber(v));

function jsonPath(obj, p) {
  let v = obj;
  for (const k of String(p || '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean)) {
    if (v === null || v === undefined || !(k in Object(v))) throw new Error(`path JSON "${p}" tidak ditemukan (berhenti di "${k}")`);
    v = v[k];
  }
  return v;
}

function extract(x, f, file, size) {
  const needTable = () => {
    if (!f.table) throw new Error(`mode "${READ_MODES[x.mode]}" hanya untuk CSV/TSV/XLSX`);
    return f.table;
  };
  switch (x.mode) {
    case 'rows':
      return f.table ? f.table.rows.length : f.text.split(/\r?\n/).filter((l) => l.trim()).length;
    case 'cell': {
      const t = needTable();
      return t.rows[rowIndex(t, x.row)][checkCol(t, colIndex(t, x.column), x.column)];
    }
    case 'lookup': {
      const t = needTable();
      const fi = checkCol(t, colIndex(t, x.findColumn), x.findColumn);
      const ci = checkCol(t, colIndex(t, x.column), x.column);
      const want = String(x.findValue ?? '').trim();
      const row = t.rows.find((r) => String(r[fi]).trim() === want);
      if (!row) throw new Error(`tidak ada baris dengan ${t.columns[fi]} = "${want}"`);
      return row[ci];
    }
    case 'agg': {
      const t = needTable();
      const ci = checkCol(t, colIndex(t, x.column), x.column);
      const vals = t.rows.map((r) => r[ci]).filter((v) => String(v).trim() !== '');
      if (x.fn === 'count') return vals.length;
      if (x.fn === 'unique') return new Set(vals.map((v) => String(v).trim())).size;
      const nums = vals.map((v, i) => {
        const n = num(v);
        if (Number.isNaN(n)) throw new Error(`nilai "${v}" di kolom ${t.columns[ci]} bukan angka`);
        return n;
      });
      if (!nums.length) throw new Error(`kolom ${t.columns[ci]} kosong`);
      const sum = nums.reduce((a, b) => a + b, 0);
      const r = { sum, avg: sum / nums.length, min: Math.min(...nums), max: Math.max(...nums) }[x.fn || 'sum'];
      return Math.round(r * 1e9) / 1e9; // buang sisa pembulatan floating point
    }
    case 'column': {
      const t = needTable();
      const ci = checkCol(t, colIndex(t, x.column), x.column);
      return t.rows.map((r) => r[ci]);
    }
    case 'table':
      return needTable();
    case 'after': {
      const label = String(x.label || '');
      const lines = f.text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const at = lines[i].toLowerCase().indexOf(label.toLowerCase());
        if (at < 0) continue;
        let rest = lines[i].slice(at + label.length).replace(/^[\s:=\-–]+/, '').trim();
        if (!rest) rest = (lines.slice(i + 1).find((l) => l.trim()) || '').trim();
        return rest;
      }
      throw new Error(`label "${label}" tidak ditemukan di file`);
    }
    case 'regex': {
      let re;
      try { re = new RegExp(x.pattern, 'i'); } catch (e) { throw new Error(`pola regex tidak valid: ${e.message}`); }
      const m = f.text.match(re);
      if (!m) throw new Error(`pola /${x.pattern}/ tidak ditemukan di file`);
      return (m[1] ?? m[0]).trim();
    }
    case 'contains':
      return f.text.toLowerCase().includes(String(x.text || '').toLowerCase());
    case 'json':
      if (f.json === undefined) throw new Error('mode "Path JSON" hanya untuk file .json');
      return jsonPath(f.json, x.jsonPath);
    case 'text':
      return f.text;
    case 'name':
      return path.basename(file);
    case 'size':
      return size;
    default:
      throw new Error(`mode "${x.mode}" tidak dikenal`);
  }
}

export default async function readfile(node, ctx, shared) {
  const d = node.data;
  let file;
  if (d.source === 'path') file = path.resolve(d.path);
  else {
    if (!shared.lastFile) throw new Error('Belum ada file dari kartu sebelumnya (Download, Generate, Database, atau Skenario "Klik & tunggu download")');
    file = shared.lastFile.path;
  }
  const { size } = await fs.stat(file).catch(() => {
    throw new Error(`File tidak ditemukan: ${file}`);
  });
  const f = await load(file, d);
  ctx.log('info', `Baca ${path.basename(file)} (${(size / 1024).toFixed(1)} KB)${f.table ? ` · ${f.table.rows.length} baris × ${f.table.columns.length} kolom` : ''}`);
  (d.extracts || []).forEach((x, i) => {
    let v;
    try {
      v = extract(x, f, file, size);
    } catch (e) {
      throw new Error(`Ambil nilai ${i + 1} ({{${x.var}}}): ${e.message}`);
    }
    ctx.setVar(x.var, v);
  });
}
