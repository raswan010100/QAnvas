// Kartu "Database": jalankan query berurutan, cek hasilnya, dan (opsional) simpan hasil
// SELECT terakhir sebagai CSV/XLSX yang bisa dipakai kartu Upload berikutnya.
import fs from 'node:fs/promises';
import path from 'node:path';
import { connect, checkResult } from '../db.js';
import { DB_TYPES } from '@/shared/constants';
import { isReadOnlySql } from '@/shared/sql';
import { toCsv, writeXlsx } from './generate.js';
import { interpolateDeep } from '../vars.js';

const short = (s, n = 70) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const cell = (v) => (v === null ? 'NULL' : short(v, 40));

/** Simpan hasil query ke variabel sesuai pilihan di kartu. */
function saveToVar(q, r, ctx) {
  const mode = q.saveMode || 'value';
  if (mode === 'affected') {
    if (r.columns) throw new Error('"baris terpengaruh" hanya untuk INSERT/UPDATE/DELETE');
    return ctx.setVar(q.saveVar, r.affected);
  }
  if (!r.columns) throw new Error(`mode "${mode}" butuh query SELECT`);
  const idx = () => {
    if (!q.saveColumn) return 0;
    const i = r.columns.findLastIndex((c) => c.toLowerCase() === String(q.saveColumn).toLowerCase());
    if (i < 0) throw new Error(`kolom "${q.saveColumn}" tidak ada di hasil (kolom: ${r.columns.join(', ')})`);
    return i;
  };
  if (mode === 'count') return ctx.setVar(q.saveVar, r.rows.length);
  if (mode === 'table') return ctx.setVar(q.saveVar, { columns: r.columns, rows: r.rows });
  if (mode === 'column') { const i = idx(); return ctx.setVar(q.saveVar, r.rows.map((row) => row[i])); }
  if (!r.rows.length) throw new Error('hasil kosong, tidak ada nilai untuk disimpan');
  return ctx.setVar(q.saveVar, r.rows[0][idx()]);
}

export default async function database(node, ctx, shared) {
  // koneksi memakai {{variabel}} yang ada saat kartu mulai; SQL disisipkan per query
  const { queries, ...connData } = node.data;
  const d = { ...interpolateDeep(connData, ctx.vars), queries };
  const where = d.dbType === 'sqlite' ? d.file : `${d.username}@${d.host}:${d.port}/${d.database || ''}`;
  ctx.log('info', `${DB_TYPES[d.dbType] || d.dbType} ${where}${d.readOnly ? ' · hanya baca' : ''}`);

  const conn = await connect(d);
  let last = null;
  try {
    const queries = (d.queries || []).filter((q) => String(q.sql || '').trim());
    for (let i = 0; i < queries.length; i++) {
      const q = { ...queries[i], sql: ctx.interp(queries[i].sql), expect: ctx.interp(queries[i].expect ?? ''), column: ctx.interp(queries[i].column ?? '') };
      if (d.readOnly && !isReadOnlySql(q.sql)) {
        throw new Error(`Query ${i + 1} ditolak karena mode "Hanya baca" aktif. Matikan opsi itu untuk INSERT/UPDATE/DELETE.`);
      }
      const t0 = Date.now();
      let r;
      try {
        r = await conn.query(q.sql);
      } catch (e) {
        throw new Error(`Query ${i + 1} error: ${e.message}`);
      }
      const ms = Date.now() - t0;
      if (r.columns) {
        last = r;
        ctx.log('ok', `  ${i + 1}. ${short(q.sql)} → ${r.rows.length} baris (${ms} ms)`);
        r.rows.slice(0, 3).forEach((row) => ctx.log('info', '     ' + short(r.columns.map((c, j) => `${c}=${cell(row[j])}`).join(' · '), 160)));
        if (r.rows.length > 3) ctx.log('info', `     … ${r.rows.length - 3} baris lagi`);
      } else {
        ctx.log('ok', `  ${i + 1}. ${short(q.sql)} → ${r.affected} baris terpengaruh (${ms} ms)`);
      }
      let msg;
      try {
        msg = checkResult(q, r);
      } catch (e) {
        throw new Error(`Query ${i + 1}: ${e.message}`);
      }
      if (msg) ctx.log('ok', `     ${msg}`);
      if (q.saveVar) {
        try {
          saveToVar(q, r, ctx);
        } catch (e) {
          throw new Error(`Query ${i + 1}, simpan ke {{${q.saveVar}}}: ${e.message}`);
        }
      }
    }

    if (d.saveAs === 'csv' || d.saveAs === 'xlsx') {
      if (!last) throw new Error('Tidak ada hasil SELECT untuk disimpan sebagai file');
      const data = { headers: last.columns, rows: last.rows.map((r) => r.map((v) => (v === null ? '' : v))) };
      const base = String(d.fileName || 'hasil-query').replace(/[\\/:*?"<>|]/g, '_').replace(/\.(csv|xlsx)$/i, '') || 'hasil-query';
      const name = `${base}.${d.saveAs}`;
      const destDir = d.dest === 'folder' ? path.resolve(d.localPath) : ctx.runDir;
      await fs.mkdir(destDir, { recursive: true });
      const file = path.join(destDir, name);
      if (d.saveAs === 'csv') await fs.writeFile(file, toCsv(data, { csvDelimiter: ',', header: true }), 'utf8');
      else await writeXlsx(data, { sheetName: 'Hasil', header: true }, file);
      shared.lastFile = { path: file, name };
      ctx.log('ok', `Hasil query disimpan: ${d.dest === 'folder' ? file : `/runs/${ctx.runId}/${encodeURIComponent(name)}`}`);
    }
  } finally {
    await Promise.resolve(conn.close()).catch(() => {});
  }
}
