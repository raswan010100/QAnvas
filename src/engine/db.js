// Koneksi database untuk kartu "Database": MySQL/MariaDB, PostgreSQL, SQL Server, SQLite.
// Semua driver mengembalikan bentuk hasil yang sama:
//   SELECT  → { columns: string[], rows: any[][] }
//   lainnya → { affected: number }
import fs from 'node:fs';
import path from 'node:path';

export const DB_TYPES = { mysql: 'MySQL / MariaDB', postgres: 'PostgreSQL', mssql: 'SQL Server', sqlite: 'SQLite' };
export const DB_PORTS = { mysql: 3306, postgres: 5432, mssql: 1433, sqlite: '' };

const READ_START = /^(select|with|show|explain|describe|desc|pragma|values)\b/i;
const WRITE_WORD = /\b(insert|update|delete|merge|drop|alter|create|truncate|grant|revoke|exec|execute|into)\b/i;

export function stripComments(sql) {
  return String(sql || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .trim();
}

/** Query dianggap "hanya baca" kalau diawali SELECT/WITH/SHOW/… , satu statement, tanpa kata kunci penulisan. */
export function isReadOnlySql(sql) {
  const s = stripComments(sql).replace(/;\s*$/, '');
  if (!READ_START.test(s)) return false;
  if (s.includes(';')) return false; // lebih dari satu statement
  const noStrings = s.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  return !WRITE_WORD.test(noStrings.replace(READ_START, ''));
}

/** Nilai dari driver → nilai yang aman ditulis ke log, CSV, dan XLSX. */
function norm(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '');
  if (typeof v === 'bigint') return String(v);
  if (Buffer.isBuffer(v)) return `<${v.length} byte>`;
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}
const shape = (columns, rows) => ({ columns, rows: rows.map((r) => r.map(norm)) });

/** Pesan error koneksi yang lebih mudah dipahami. */
function friendly(e, d) {
  const where = `${d.host}:${Number(d.port) || DB_PORTS[d.dbType]}`;
  const code = e.code || e.originalError?.code || '';
  const msg = String(e.message || e);
  if (code === 'ECONNREFUSED' || /ECONNREFUSED|Could not connect/i.test(msg)) return `Tidak bisa terhubung ke ${where}. Pastikan server database berjalan dan host/port benar.`;
  if (code === 'ENOTFOUND' || /ENOTFOUND|getaddrinfo/i.test(msg)) return `Host "${d.host}" tidak ditemukan.`;
  if (code === 'ETIMEDOUT' || /timeout|timed out/i.test(msg)) return `Koneksi ke ${where} timeout. Cek firewall/VPN atau host/port.`;
  if (/password authentication failed|Access denied|Login failed/i.test(msg)) return `Login ditolak: username atau password salah (${msg}).`;
  if (/does not exist|Unknown database|Cannot open database/i.test(msg)) return `Database tidak ditemukan (${msg}).`;
  return msg;
}

export async function connect(d) {
  try {
    return await connectRaw(d);
  } catch (e) {
    throw new Error(d.dbType === 'sqlite' ? String(e.message || e) : friendly(e, d));
  }
}

async function connectRaw(d) {
  const type = d.dbType;
  const password = d.password || '';
  const port = Number(d.port) || DB_PORTS[type];

  if (type === 'mysql') {
    const mysql = (await import('mysql2/promise')).default;
    const c = await mysql.createConnection({
      host: d.host, port, user: d.username, password, database: d.database || undefined,
      ssl: d.ssl ? { rejectUnauthorized: false } : undefined,
      connectTimeout: 15000, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true,
    });
    if (d.readOnly) await c.query('SET SESSION TRANSACTION READ ONLY');
    return {
      async query(sql) {
        const [res, fields] = await c.query({ sql, rowsAsArray: true });
        if (Array.isArray(res) && fields) return shape(fields.map((f) => f.name), res);
        return { affected: res.affectedRows ?? 0 };
      },
      version: async () => (await c.query('SELECT VERSION() AS v'))[0][0].v,
      close: () => c.end(),
    };
  }

  if (type === 'postgres') {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(1082, (v) => v); // kolom DATE tetap teks, tidak digeser zona waktu
    const c = new pg.Client({
      host: d.host, port, user: d.username, password, database: d.database || undefined,
      ssl: d.ssl ? { rejectUnauthorized: false } : undefined, connectionTimeoutMillis: 15000,
    });
    await c.connect();
    if (d.readOnly) await c.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');
    return {
      async query(sql) {
        let res = await c.query({ text: sql, rowMode: 'array' });
        if (Array.isArray(res)) res = res[res.length - 1]; // beberapa statement: ambil hasil terakhir
        if (res.fields && res.fields.length) return shape(res.fields.map((f) => f.name), res.rows);
        return { affected: res.rowCount ?? 0 };
      },
      version: async () => (await c.query('SELECT version() AS v')).rows[0].v,
      close: () => c.end(),
    };
  }

  if (type === 'mssql') {
    const mssql = (await import('mssql')).default;
    const pool = await new mssql.ConnectionPool({
      server: d.host, port, user: d.username, password, database: d.database || undefined,
      options: { encrypt: !!d.ssl, trustServerCertificate: true },
      connectionTimeout: 15000, requestTimeout: 60000,
    }).connect();
    return {
      async query(sql) {
        // mode hanya baca: setiap query dijalankan dalam transaksi yang selalu di-rollback
        const tx = d.readOnly ? new mssql.Transaction(pool) : null;
        if (tx) await tx.begin();
        try {
          const req = tx ? new mssql.Request(tx) : pool.request();
          req.arrayRowMode = true;
          const res = await req.query(sql);
          const i = (res.recordsets || []).length - 1;
          if (i >= 0) return shape(res.columns[i].map((c) => c.name), res.recordsets[i]);
          return { affected: (res.rowsAffected || []).reduce((a, b) => a + b, 0) };
        } finally {
          if (tx) await tx.rollback().catch(() => {});
        }
      },
      version: async () => (await pool.request().query('SELECT @@VERSION AS v')).recordset[0].v.split('\n')[0],
      close: () => pool.close(),
    };
  }

  if (type === 'sqlite') {
    const file = path.resolve(d.file || '');
    if (!fs.existsSync(file)) throw new Error(`File database tidak ditemukan: ${file}`);
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: !!d.readOnly });
    return {
      async query(sql) {
        const st = db.prepare(sql);
        const cols = typeof st.columns === 'function' ? st.columns().map((c) => c.name) : null;
        if (cols ? cols.length : READ_START.test(stripComments(sql))) {
          const objs = st.all();
          const columns = cols || Object.keys(objs[0] || {});
          return shape(columns, objs.map((o) => columns.map((k) => o[k])));
        }
        return { affected: Number(st.run().changes) };
      },
      version: async () => db.prepare('SELECT sqlite_version() AS v').get().v,
      close: async () => db.close(),
    };
  }

  throw new Error(`Jenis database "${type}" tidak didukung`);
}

// ---------- cek hasil ----------
export const CHECKS = {
  none: 'Tanpa cek',
  rowsEq: 'Jumlah baris =',
  rowsGte: 'Jumlah baris ≥',
  rowsLte: 'Jumlah baris ≤',
  empty: 'Hasil kosong',
  notEmpty: 'Hasil tidak kosong',
  valueEq: 'Nilai = (baris 1)',
  valueContains: 'Nilai mengandung (baris 1)',
  affectedEq: 'Baris terpengaruh =',
};
export const CHECK_NEEDS_VALUE = ['rowsEq', 'rowsGte', 'rowsLte', 'valueEq', 'valueContains', 'affectedEq'];
export const CHECK_NUMERIC = ['rowsEq', 'rowsGte', 'rowsLte', 'affectedEq'];

/** Lempar Error kalau hasil query tidak sesuai harapan. */
export function checkResult(q, r) {
  const c = q.check || 'none';
  if (c === 'none') return null;
  const isSelect = Array.isArray(r.columns);
  const n = isSelect ? r.rows.length : null;
  const exp = q.expect ?? '';
  const needSelect = () => {
    if (!isSelect) throw new Error(`cek "${CHECKS[c]}" butuh query SELECT`);
  };
  switch (c) {
    case 'rowsEq': needSelect(); if (n !== Number(exp)) throw new Error(`jumlah baris ${n}, seharusnya ${exp}`); break;
    case 'rowsGte': needSelect(); if (n < Number(exp)) throw new Error(`jumlah baris ${n}, seharusnya minimal ${exp}`); break;
    case 'rowsLte': needSelect(); if (n > Number(exp)) throw new Error(`jumlah baris ${n}, seharusnya maksimal ${exp}`); break;
    case 'empty': needSelect(); if (n !== 0) throw new Error(`hasil berisi ${n} baris, seharusnya kosong`); break;
    case 'notEmpty': needSelect(); if (n === 0) throw new Error('hasil kosong'); break;
    case 'affectedEq':
      if (isSelect) throw new Error('cek "Baris terpengaruh" untuk INSERT/UPDATE/DELETE, bukan SELECT');
      if (r.affected !== Number(exp)) throw new Error(`baris terpengaruh ${r.affected}, seharusnya ${exp}`);
      break;
    case 'valueEq':
    case 'valueContains': {
      needSelect();
      if (!n) throw new Error('hasil kosong, tidak ada nilai untuk dicek');
      const idx = q.column ? r.columns.findIndex((x) => x.toLowerCase() === String(q.column).toLowerCase()) : 0;
      if (idx < 0) throw new Error(`kolom "${q.column}" tidak ada di hasil (kolom: ${r.columns.join(', ')})`);
      const actual = r.rows[0][idx] === null ? 'NULL' : String(r.rows[0][idx]);
      const ok = c === 'valueEq' ? actual === String(exp) : actual.includes(String(exp));
      if (!ok) throw new Error(`nilai ${r.columns[idx]} = "${actual}", seharusnya ${c === 'valueEq' ? '' : 'mengandung '}"${exp}"`);
      break;
    }
    default:
      throw new Error(`cek "${c}" tidak dikenal`);
  }
  return `cek ${CHECKS[c]}${CHECK_NEEDS_VALUE.includes(c) ? ' ' + exp : ''} ✓`;
}
