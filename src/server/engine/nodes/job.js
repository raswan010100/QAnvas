// Kartu "Hit Job": jalankan perintah di server lewat SSH, tampilkan output-nya di log,
// cek exit code, lalu simpan output ke variabel.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Client } from 'ssh2';

const MAX_LOG_LINES = 200; // baris output yang ditampilkan langsung di log
const MAX_KEEP = 5 * 1024 * 1024; // output yang disimpan untuk variabel (5 MB)

const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

async function credentials(d) {
  if (d.authType !== 'key') return { password: d.password || '' };
  const file = d.keyPath.startsWith('~') ? path.join(os.homedir(), d.keyPath.slice(1)) : path.resolve(d.keyPath);
  try {
    return { privateKey: await fs.readFile(file), passphrase: d.passphrase || undefined };
  } catch {
    throw new Error(`Private key tidak bisa dibaca: ${file}`);
  }
}

/** Jalankan perintah; resolve { code, signal, stdout, stderr }. */
function run(d, auth, ctx) {
  const timeout = (Number(d.timeoutSec) || 300) * 1000;
  const command = d.cwd ? `cd ${quote(d.cwd)} && ${d.command}` : d.command;

  return new Promise((resolve, reject) => {
    const conn = new Client();
    let stdout = '', stderr = '', shown = 0, timer, exitCode = null, exitSignal = null;
    const showLines = (chunk, level) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (!line.trim()) continue;
        if (shown < MAX_LOG_LINES) ctx.log(level, `  │ ${line}`);
        else if (shown === MAX_LOG_LINES) ctx.log('info', `  │ … output berikutnya tidak ditampilkan (tetap tersimpan untuk variabel)`);
        shown++;
      }
    };
    const fail = (e) => {
      clearTimeout(timer);
      conn.end();
      reject(e);
    };

    conn
      .on('ready', () => {
        conn.exec(command, (err, stream) => {
          if (err) return fail(new Error(`Perintah tidak bisa dijalankan: ${err.message}`));
          timer = setTimeout(() => {
            stream.close();
            fail(new Error(`Perintah belum selesai setelah ${timeout / 1000} detik (dihentikan)`));
          }, timeout);
          stream
            .on('data', (b) => {
              const s = b.toString('utf8');
              if (stdout.length < MAX_KEEP) stdout += s;
              showLines(s, 'info');
            })
            // exit code datang lewat event 'exit'; 'close' menandai stream selesai
            .on('exit', (code, signal) => {
              exitCode = code ?? null;
              exitSignal = signal ?? null;
            })
            .on('close', () => {
              clearTimeout(timer);
              conn.end();
              resolve({ code: exitCode, signal: exitSignal, stdout, stderr });
            });
          stream.stderr.on('data', (b) => {
            const s = b.toString('utf8');
            if (stderr.length < MAX_KEEP) stderr += s;
            showLines(s, 'warn');
          });
        });
      })
      .on('error', (e) => {
        const msg = e.level === 'client-authentication' ? 'Login SSH ditolak: username, password, atau key salah'
          : e.code === 'ECONNREFUSED' ? `Tidak bisa terhubung ke ${d.host}:${d.port || 22}. Pastikan SSH aktif dan port benar.`
          : e.code === 'ENOTFOUND' ? `Host "${d.host}" tidak ditemukan.`
          : /timed out/i.test(e.message) ? `Koneksi ke ${d.host}:${d.port || 22} timeout.`
          : e.message;
        fail(new Error(msg));
      })
      .connect({ host: d.host, port: Number(d.port) || 22, username: d.username, readyTimeout: 20000, ...auth });
  });
}

function pick(s, r) {
  switch (s.source) {
    case 'stdout': return r.stdout.trim();
    case 'stderr': return r.stderr.trim();
    case 'exit': return r.code;
    case 'regex': {
      const m = r.stdout.match(new RegExp(s.pattern, 'm'));
      if (!m) throw new Error(`pola /${s.pattern}/ tidak ditemukan di output`);
      return (m[1] ?? m[0]).trim();
    }
    default:
      throw new Error(`sumber "${s.source}" tidak dikenal`);
  }
}

export default async function job(node, ctx) {
  const d = node.data;
  ctx.log('info', `SSH ${d.username}@${d.host}:${d.port || 22}${d.cwd ? ` · di ${d.cwd}` : ''}`);
  ctx.log('info', `  $ ${d.command.replace(/\s*\n\s*/g, ' ⏎ ')}`);
  const t0 = Date.now();
  const r = await run(d, await credentials(d), ctx);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);

  const expected = String(d.expectExit ?? '') === '' ? 0 : Number(d.expectExit);
  if (r.code !== expected) {
    const what = r.code === null
      ? `Job berhenti tanpa exit code${r.signal ? ` (sinyal ${r.signal})` : ''}`
      : `Job selesai dengan exit code ${r.code}, seharusnya ${expected}`;
    const err = r.stderr.trim().split(/\r?\n/).slice(-1)[0];
    throw new Error(`${what} (${secs} dtk)${err ? `: ${err}` : ''}`);
  }
  ctx.log('ok', `  Job selesai, exit code ${r.code} (${secs} dtk)`);

  (d.saves || []).forEach((s, i) => {
    let v;
    try {
      v = pick(s, r);
    } catch (e) {
      throw new Error(`Simpan ${i + 1} ({{${s.var}}}): ${e.message}`);
    }
    ctx.setVar(s.var, v);
  });
}
