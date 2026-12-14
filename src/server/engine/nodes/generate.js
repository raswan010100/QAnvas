// Kartu "Generate File": buat file CSV / XLSX / PDF dari pengaturan kolom atau data manual.
// File hasilnya jadi "file terakhir" sehingga bisa dipakai kartu Upload berikutnya.
import fs from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { chromium } from 'playwright';
import { generateData } from '../datagen.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function toCsv({ headers, rows }, d) {
  const sep = d.csvDelimiter === 'tab' ? '\t' : [';', '|'].includes(d.csvDelimiter) ? d.csvDelimiter : ',';
  const cell = (v) => {
    const s = String(v ?? '');
    // kutip hanya kalau perlu (berisi pemisah, kutip, atau baris baru); spasi di awal/akhir dibiarkan
    // apa adanya supaya kolom berlebar tetap (format |kanan:N) tidak berubah jadi "teks   "
    return s.includes(sep) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) => r.map(cell).join(sep));
  if (d.header !== false) lines.unshift(headers.map(cell).join(sep));
  return (d.bom ? '﻿' : '') + lines.join('\r\n') + '\r\n';
}

export async function writeXlsx({ headers, rows }, d, file) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet((d.sheetName || 'Data').replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Data');
  if (d.header !== false) {
    ws.addRow(headers).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  }
  rows.forEach((r) => ws.addRow(r));
  headers.forEach((h, i) => {
    const longest = Math.max(String(h).length, ...rows.slice(0, 200).map((r) => String(r[i] ?? '').length));
    ws.getColumn(i + 1).width = Math.min(Math.max(longest + 2, 8), 60);
  });
  await wb.xlsx.writeFile(file);
}

async function writePdf({ headers, rows }, d, file) {
  const wide = headers.length > 6;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font:10px/1.4 Arial,Helvetica,sans-serif;color:#111;margin:0}
    h1{font-size:16px;margin:0 0 4px}p{color:#666;margin:0 0 12px}
    table{border-collapse:collapse;width:100%}thead{display:table-header-group}
    th{background:#1240e0;color:#fff;text-align:left}th,td{border:1px solid #ccd;padding:4px 6px;vertical-align:top;word-break:break-word}
    tr:nth-child(even) td{background:#f3f5fb}</style></head><body>
    ${d.pdfTitle ? `<h1>${esc(d.pdfTitle)}</h1>` : ''}<p>${rows.length} baris · dibuat ${esc(new Date().toLocaleString('id-ID'))}</p>
    <table>${d.header !== false ? `<thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}
    <tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  // PDF hanya bisa dibuat Chromium dalam mode headless, jadi pakai browser tersendiri
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || undefined });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: file, format: 'A4', landscape: wide, margin: { top: '14mm', bottom: '14mm', left: '10mm', right: '10mm' }, printBackground: true });
  } finally {
    await browser.close();
  }
}

export default async function generate(node, ctx, shared) {
  const d = node.data;
  const format = ['csv', 'xlsx', 'pdf'].includes(d.format) ? d.format : 'csv';
  const data = generateData(d, { vars: ctx.vars });
  if (d.mode !== 'manual') {
    ctx.log('info', `Seed ${data.seed} · ${data.rows.length} baris · ${data.headers.length} kolom`);
    // nama kolom kembar tetap diizinkan (file tetap dibuat), cukup diberi peringatan
    const seen = new Set();
    const dupes = [...new Set(data.headers.map((h) => String(h ?? '').trim()).filter((h) => h && (seen.has(h) || !seen.add(h))))];
    if (dupes.length) ctx.log('warn', `Ada nama kolom yang sama: ${dupes.join(', ')}. File tetap dibuat; token {nama kolom} di Pola memakai kolom terakhir yang bernama sama.`);
    data.sources.forEach((s) => ctx.log('info', `Data dari {{${s.name}}}: ${s.count} baris`));
    data.notes.forEach((n) => ctx.log('warn', n));
    if (!data.rows.length) ctx.log('warn', 'Variabel tidak berisi data, file hanya berisi nama kolom');
    if (data.badRows.length) {
      const list = data.badRows.slice(0, 20).join(', ') + (data.badRows.length > 20 ? ', …' : '');
      ctx.log('warn', `${data.badRows.length} baris berisi data negatif: baris ${list}`);
    }
  } else ctx.log('info', `Data manual · ${data.rows.length} baris · ${data.headers.length} kolom`);

  const base = String(d.fileName || 'data').replace(/[\\/:*?"<>|]/g, '_').replace(/\.(csv|xlsx|pdf)$/i, '') || 'data';
  const name = `${base}.${format}`;
  const destDir = d.dest === 'folder' ? path.resolve(d.localPath) : ctx.runDir;
  await fs.mkdir(destDir, { recursive: true });
  const file = path.join(destDir, name);

  if (format === 'csv') await fs.writeFile(file, toCsv(data, d), 'utf8');
  if (format === 'xlsx') await writeXlsx(data, d, file);
  if (format === 'pdf') await writePdf(data, d, file);

  const { size } = await fs.stat(file);
  shared.lastFile = { path: file, name };
  const where = d.dest === 'folder' ? file : `/runs/${ctx.runId}/${encodeURIComponent(name)}`;
  ctx.log('ok', `File dibuat (${(size / 1024).toFixed(1)} KB): ${where}`);
}
