// Menjalankan workflow: urutkan kartu mengikuti sambungan, eksekusi satu per satu,
// dan siarkan log ke browser lewat EventEmitter (diteruskan sebagai SSE).
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import { dirs, newId, projectOf } from '../store.js';
import { problems } from '@/shared/validate';
import upload from './nodes/upload.js';
import scenario from './nodes/scenario.js';
import { runVersion } from '../repo/sync.js';
import download from './nodes/download.js';
import generate from './nodes/generate.js';
import database from './nodes/database.js';
import readfile from './nodes/readfile.js';
import verify from './nodes/verify.js';
import api from './nodes/api.js';
import job from './nodes/job.js';
import report from './nodes/report.js';
import setvar from './nodes/setvar.js';
import { GENERATOR_NAMES } from '@/shared/pattern';
import { VAR_NAME, interpolate, interpolateDeep, resolveValue, preview, typeOf, isTable } from './vars.js';
import { toRowTable } from '@/shared/table';
import { LOOP_MAX, loopMembers, nestedLoops } from '@/shared/loop';
import { builtinValues, rawValue, varProblems } from '@/shared/wfvars';
import { parseCaseIds } from '@/shared/testrail';
import { sendRunToTestRail } from '../testrail/service.js';

const handlers = { start: async () => {}, upload, download, generate, database, scenario, readfile, verify, api, job, report, setvar };
// kartu yang selalu dijalankan paling akhir, juga saat ada kartu yang gagal (di mana pun posisinya)
const FINAL = new Set(['report']);
// kartu ini menyisipkan {{variabel}} sendiri per langkah/query/kondisi (karena variabel bisa dibuat di tengah kartu)
const LAZY = new Set(['scenario', 'database', 'verify', 'setvar']);
// runId -> run, disimpan di globalThis supaya tetap satu walau modul dimuat ulang (hot reload / beberapa route)
export const runs = (globalThis.__qaflowRuns ??= new Map());

/**
 * Kotak Ulangi: isi kotak digabung ke kotaknya, jadi urutan luar melihat kotak sebagai satu kartu.
 * Sambungan dari luar ke kartu di dalam kotak (atau sebaliknya) dianggap sambungan ke kotak itu.
 */
function collapsed(wf) {
  const members = loopMembers(wf.nodes || []);
  if (!members.size) return { graph: wf, members };
  const map = (id) => members.get(id) ?? id;
  const seen = new Set();
  const edges = [];
  for (const e of wf.edges || []) {
    const from = map(e.from), to = map(e.to);
    if (from === to || seen.has(`${from}>${to}`)) continue;
    seen.add(`${from}>${to}`);
    edges.push({ from, to });
  }
  return { graph: { ...wf, nodes: wf.nodes.filter((n) => !members.has(n.id)), edges }, members };
}

/** Isi kotak Ulangi dalam urutan jalan (mengikuti sambungan di dalam kotak; yang lepas: dari kiri atas). */
export function loopBody(wf, loopId, members = loopMembers(wf.nodes || [])) {
  const inside = wf.nodes.filter((n) => members.get(n.id) === loopId);
  const ids = new Set(inside.map((n) => n.id));
  const byId = new Map(inside.map((n) => [n.id, n]));
  const edges = (wf.edges || []).filter((e) => ids.has(e.from) && ids.has(e.to));
  const indeg = new Map(inside.map((n) => [n.id, 0]));
  edges.forEach((e) => indeg.set(e.to, indeg.get(e.to) + 1));
  const pos = (id) => byId.get(id).position;
  const byPlace = (a, b) => pos(a).x - pos(b).x || pos(a).y - pos(b).y;
  const queue = inside.map((n) => n.id).filter((id) => indeg.get(id) === 0).sort(byPlace);
  const out = [];
  while (queue.length) {
    const id = queue.shift();
    out.push(byId.get(id));
    const next = [];
    edges.filter((e) => e.from === id).forEach((e) => {
      indeg.set(e.to, indeg.get(e.to) - 1);
      if (indeg.get(e.to) === 0) next.push(e.to);
    });
    queue.push(...next.sort(byPlace));
  }
  if (out.length < inside.length) throw new Error('Isi kotak Ulangi berisi sambungan melingkar');
  return out;
}

/**
 * Kartu awal run. startId = kartu Start yang dipilih (tombol ▶ di kartu itu).
 * Tanpa startId: semua kartu Start (atau kartu tanpa input jika tidak ada Start).
 */
function runRoots(wf, startId) {
  if (startId) {
    const start = wf.nodes.find((n) => n.id === startId);
    if (!start || start.type !== 'start') throw new Error('Kartu Start yang dipilih tidak ditemukan (mungkin sudah dihapus)');
    return [start];
  }
  const starts = wf.nodes.filter((n) => n.type === 'start');
  return starts.length ? starts : wf.nodes.filter((n) => !wf.edges.some((e) => e.to === n.id));
}

/** Id semua kartu yang terjangkau dari roots lewat sambungan. */
function reachable(wf, roots) {
  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const reach = new Set();
  const bfs = [...roots];
  while (bfs.length) {
    const n = bfs.shift();
    if (!n || reach.has(n.id)) continue;
    reach.add(n.id);
    wf.edges.filter((e) => e.from === n.id).forEach((e) => bfs.push(byId.get(e.to)));
  }
  return reach;
}

/** Urutan eksekusi: semua kartu yang tersambung ke kartu Start yang dipilih, dalam urutan topologis. */
export function executionOrder(original, startId) {
  // isi kotak Ulangi dijalankan oleh kotaknya (lihat runLoop)
  const wf = collapsed(original).graph;
  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  // 1) kartu yang terjangkau dari kartu Start
  const reach = reachable(wf, runRoots(wf, startId));
  // 2) urutan topologis (Kahn): kartu jalan setelah semua kartu sebelumnya selesai
  const edges = wf.edges.filter((e) => reach.has(e.from) && reach.has(e.to));
  const indeg = new Map([...reach].map((id) => [id, 0]));
  edges.forEach((e) => indeg.set(e.to, indeg.get(e.to) + 1));
  const queue = [...reach].filter((id) => indeg.get(id) === 0);
  const out = [];
  while (queue.length) {
    const id = queue.shift();
    out.push(byId.get(id));
    edges.filter((e) => e.from === id).forEach((e) => {
      indeg.set(e.to, indeg.get(e.to) - 1);
      if (indeg.get(e.to) === 0) queue.push(e.to);
    });
  }
  if (out.length < reach.size) throw new Error('Workflow berisi sambungan melingkar (loop)');
  // kartu Report dilewati di sini (sambungannya tetap meneruskan urutan); dijalankan di akhir
  return out.filter((n) => !FINAL.has(n.type));
}

/**
 * @param {any} wf
 * @param {{ startId?: string | null }} [opts] startId = kartu Start yang dipilih
 */
function safeRunVersion(wf) {
  try {
    return runVersion(wf);
  } catch {
    return null;
  }
}

/** Case TestRail yang ditautkan di kartu Start yang dijalankan (lihat kartu Start → Case TestRail). */
function testrailLinks(wf, startId) {
  const starts = (wf.nodes || []).filter((n) => n.type === 'start' && (!startId || n.id === startId));
  const cases = [];
  const invalid = [];
  let auto = false;
  for (const s of starts) {
    const p = parseCaseIds(s.data?.testrailCases);
    for (const id of p.ids) if (!cases.includes(id)) cases.push(id);
    invalid.push(...p.invalid);
    if (p.ids.length && s.data?.testrailSend !== false) auto = true;
  }
  return { cases, invalid, auto };
}

/**
 * Kartu Report yang akan dijalankan oleh run dari kartu Start ini (yang tersambung ke alurnya).
 * Dipakai juga sebelum run dimulai, untuk memastikan folder report sudah ditentukan.
 */
export function reportCards(original, startId) {
  try {
    const wf = collapsed(original).graph;
    const reach = reachable(wf, runRoots(wf, startId));
    return wf.nodes.filter((n) => FINAL.has(n.type) && reach.has(n.id));
  } catch {
    // kartu Start tidak ditemukan: dilaporkan saat run
    return [];
  }
}

export function startRun(wf, opts = {}) {
  const startId = opts.startId ?? null;
  const tr = testrailLinks(wf, startId);
  const run = {
    id: newId(),
    /** kartu Start yang dipilih; null = semua kartu Start */
    startId,
    workflowId: wf.id,
    workflowName: wf.name,
    /** project workflow ini: menentukan folder tujuan report */
    project: projectOf(wf),
    /** versi skenario dari repo bersama yang dipakai run ini (dicantumkan di log & report) */
    scenarioVersion: safeRunVersion(wf),
    /** test case TestRail dari kartu Start ini; hasil dikirim otomatis bila testrailAuto */
    testrailCases: tr.cases,
    testrailAuto: tr.auto,
    testrailInvalid: tr.invalid,
    /** catatan pengiriman ke TestRail (diisi setelah terkirim) */
    testrail: null,
    status: 'running',
    /** diset true oleh stopRun(); loop berhenti & browser ditutup */
    cancelled: false,
    abort: new AbortController(),
    ctx: null, // diisi saat execute berjalan, agar stopRun bisa menutup browser
    startedAt: new Date().toISOString(),
    finishedAt: null,
    nodes: {},
    /** hasil per kartu (urutan jalan): status, durasi, error, detail untuk report */
    results: [],
    logs: [],
    vars: {}, // ringkasan variabel untuk UI
    events: [], // urutan asli event, untuk diputar ulang ke klien yang baru terhubung
    emitter: new EventEmitter(),
  };
  run.emitter.setMaxListeners(50);
  runs.set(run.id, run);
  execute(run, wf).catch((e) => console.error('[run]', e));
  return run;
}

/** Hentikan run yang sedang berjalan: setel flag, batalkan operasi, tutup browser. */
export async function stopRun(id) {
  const run = runs.get(id);
  if (!run || run.status !== 'running') return false;
  run.cancelled = true;
  try {
    run.abort.abort();
  } catch {}
  // tutup browser agar aksi Playwright yang sedang berjalan langsung berhenti
  try {
    await run.ctx?.browser?.close();
  } catch {}
  return true;
}

function emit(run, event) {
  if (event.type === 'log') run.logs.push(event);
  if (event.type !== 'done') run.events.push(event);
  run.emitter.emit('event', event);
}

const sleep = (ms, signal) =>
  new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true });
  });

async function execute(run, wf) {
  /** putaran kotak Ulangi yang sedang berjalan (null di luar kotak) */
  const loopNow = { iter: null };
  const runDir = path.join(dirs.runs, run.id);
  await fs.mkdir(runDir, { recursive: true });
  // nilai variabel workflow yang ditandai rahasia tidak boleh muncul di log
  const secrets = [];
  const redact = (msg) => {
    let out = String(msg);
    for (const sv of secrets) out = out.split(sv).join('••••••');
    return out;
  };
  const ctx = {
    runId: run.id,
    runDir,
    browser: null,
    context: null,
    // iter = putaran kotak Ulangi yang sedang berjalan (untuk memisahkan log per putaran di report)
    log: (level, msg, nodeId) => emit(run, { type: 'log', t: Date.now(), level, msg: redact(msg), nodeId, ...(loopNow.iter ? { iter: loopNow.iter } : {}) }),
    vars: {},
    softFailures: [],
    run,
    workflow: wf,
    signal: run.abort.signal,
  };
  run.ctx = ctx;
  ctx.interp = (s) => interpolate(s, ctx.vars);
  ctx.resolve = (s) => resolveValue(s, ctx.vars);
  ctx.setVar = (name, value, nodeId, quiet = false) => {
    const n = String(name || '').trim();
    if (!VAR_NAME.test(n)) throw new Error(`nama variabel "${n}" tidak valid (pakai huruf, angka, garis bawah; tidak diawali angka)`);
    if (GENERATOR_NAMES.has(n)) throw new Error(`nama variabel "${n}" dipakai untuk pembuat nilai {{${n}:…}}, pakai nama lain`);
    ctx.vars[n] = value;
    // Pratinjau disimpan di data run dan dikirim ke browser: samarkan nilai rahasia di dalamnya.
    const t = tableInfo(value);
    if (t.sample) t.sample = t.sample.map((r) => r.map((c) => (typeof c === 'string' ? redact(c) : c)));
    const info = { type: typeOf(value), preview: redact(preview(value, 300)), ...t };
    run.vars[n] = info;
    emit(run, { type: 'var', name: n, vtype: info.type, preview: info.preview, columns: info.columns, count: info.count, sample: info.sample });
    if (!quiet) ctx.log('info', `     {{${n}}} = ${preview(value)}`, nodeId);
  };
  const setNode = (nodeId, status) => {
    run.nodes[nodeId] = status;
    emit(run, { type: 'node', nodeId, status });
  };

  /** Jalankan satu kartu dan catat hasilnya di run.results. Melempar error kalau kartu gagal. */
  const runNode = async (node, iter = null) => {
    const base = node.data?.name || node.type;
    const res = {
      nodeId: node.id,
      type: node.type,
      // di dalam kotak Ulangi: hasil per putaran
      name: iter ? `${base} · putaran ${iter.i}/${iter.n}` : base,
      ...(iter ? { iteration: iter.i, loopId: iter.loopId } : {}),
      status: 'running',
      startedAt: new Date().toISOString(),
      ms: 0,
      error: null,
      summary: null,
      details: {},
    };
    run.results.push(res);
    setNode(node.id, 'running');
    ctx.log('info', `▶ ${res.name}`, node.id);
    const t0 = Date.now();
    const done = (status, extra = {}) => {
      Object.assign(res, { status, ms: Date.now() - t0 }, extra);
      setNode(node.id, status);
    };
    const p = problems(node);
    if (p.length) {
      const msg = `Kartu "${res.name}" belum lengkap: ${p.join(', ')}`;
      done('failed', { error: msg });
      throw new Error(msg);
    }
    let result;
    try {
      const live = LAZY.has(node.type) ? node : { ...node, data: prepareData(node, ctx.vars) };
      const child = {
        ...ctx,
        log: (lvl, m) => ctx.log(lvl, m, node.id),
        setVar: (n, v) => ctx.setVar(n, v, node.id),
        // detail untuk kartu Report (kondisi Verify, screenshot Skenario, …)
        report: (detail) => Object.assign(res.details, detail),
      };
      result = await handlers[node.type](live, child, ctx);
    } catch (e) {
      if (run.cancelled) {
        done('skipped');
        throw e;
      }
      done('failed', { error: e.message });
      throw e;
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (result?.soft === 'failed') {
      done('failed', { summary: result.summary, soft: true });
      ctx.log('error', `✕ ${res.name}: ${result.summary} — lanjut ke kartu berikutnya`, node.id);
      return;
    }
    done('ok');
    ctx.log('ok', `✓ ${res.name} selesai (${secs} dtk)`, node.id);
  };

  const nested = nestedLoops(wf.nodes || []);
  const members = loopMembers(wf.nodes || []);

  /**
   * Kotak Ulangi: jalankan isinya berulang — untuk setiap baris tabel/daftar, N kali, atau sampai berhasil.
   * Putaran yang gagal: lanjut (kegagalan dicatat, run berakhir gagal) atau hentikan run (onFail = stop).
   */
  const runLoop = async (node) => {
    const d = node.data || {};
    const name = d.name || 'Ulangi';
    const res = { nodeId: node.id, type: 'loop', name, status: 'running', startedAt: new Date().toISOString(), ms: 0, error: null, summary: null, details: {} };
    run.results.push(res);
    setNode(node.id, 'running');
    const t0 = Date.now();
    const finish = (status, extra = {}) => {
      Object.assign(res, { status, ms: Date.now() - t0 }, extra);
      setNode(node.id, status);
    };
    const fail = (msg) => {
      finish('failed', { error: msg });
      return new Error(msg);
    };
    const p = problems(node);
    if (p.length) throw fail(`Kotak "${name}" belum lengkap: ${p.join(', ')}`);
    if (nested.has(node.id)) throw fail(`Kotak "${name}" bersarang dengan kotak Ulangi lain (kotak di dalam kotak belum didukung) — pindahkan kotak yang di dalam keluar`);
    let body;
    try {
      body = loopBody(wf, node.id, members);
    } catch (e) {
      throw fail(e.message);
    }

    // berapa putaran, dan nilai {{baris}} setiap putaran
    let total;
    let rows = null;
    const rowVar = String(d.rowVar || 'baris').trim();
    if (d.mode === 'rows') {
      const src = String(d.source || '').trim().replace(/^\{\{\s*|\s*\}\}$/g, '');
      if (!(src in ctx.vars)) throw fail(`{{${src}}} belum ada. Isi dulu lewat kartu sebelum kotak ini (Baca File, Database, Set Variabel), atau di menu Variabel.`);
      const table = toRowTable(ctx.vars[src]);
      if (!table) throw fail(`{{${src}}} bukan tabel atau daftar, jadi tidak bisa diulang per baris`);
      rows = table.list ? table.rows.map((r) => r[0]) : table.rows.map((r) => Object.fromEntries(table.columns.map((c, i) => [c, r[i]])));
      total = rows.length;
      if (total > LOOP_MAX) throw fail(`{{${src}}} berisi ${total} baris; batas kotak Ulangi ${LOOP_MAX} putaran`);
    } else if (d.mode === 'count') {
      total = Number(ctx.interp(String(d.count ?? '')));
      if (!Number.isInteger(total) || total < 1 || total > LOOP_MAX) throw fail(`jumlah putaran "${d.count}" → ${total}; harus bilangan bulat 1–${LOOP_MAX}`);
    } else {
      total = Number(d.maxTries);
    }
    const until = d.mode === 'until';
    const delay = Math.max(0, Number(d.delaySec) || 0);
    const stopOnFail = d.onFail === 'stop';
    const what = until ? `ulangi sampai berhasil (maks ${total} kali)` : rows ? `${total} baris dari {{${String(d.source).replace(/[{}]/g, '').trim()}}}` : `${total} kali`;
    ctx.log('info', `▶ ${name}: ${what}${delay ? `, jeda ${delay} dtk` : ''}`, node.id);
    if (!body.length) {
      ctx.log('warn', `Kotak "${name}" kosong — seret kartu ke dalam bingkainya`, node.id);
      finish('ok', { summary: 'kosong' });
      return;
    }
    if (!total) {
      ctx.log('warn', `${name}: tidak ada baris untuk diulang — isi kotak dilewati`, node.id);
      finish('ok', { summary: '0 baris' });
      return;
    }

    let passed = 0;
    let failed = 0;
    let done = 0;
    // ringkasan per putaran untuk report: data baris, status, durasi, alasan gagal
    const iterations = [];
    res.details.loop = { mode: d.mode, rowVar: rows ? rowVar : null, iterations };
    let succeeded = false;
    const progress = () => emit(run, { type: 'loop', nodeId: node.id, i: done, n: total, passed, failed, until });
    try {
      for (let i = 1; i <= total; i++) {
        if (run.cancelled) break;
        if (i > 1 && delay) await sleep(delay * 1000, run.abort.signal);
        if (run.cancelled) break;
        if (d.freshBrowser && ctx.browser) {
          await ctx.browser.close().catch(() => {});
          ctx.browser = null;
          ctx.context = null;
        }
        ctx.setVar('putaran', i, node.id, true);
        ctx.setVar('jumlah_putaran', total, node.id, true);
        if (rows) ctx.setVar(rowVar, rows[i - 1], node.id, true);
        loopNow.iter = i;
        ctx.log('info', `↻ ${until ? 'Percobaan' : 'Putaran'} ${i}/${total}${rows ? ` · {{${rowVar}}} = ${preview(rows[i - 1], 140)}` : ''}`, node.id);
        const softBefore = ctx.softFailures.length;
        const it0 = Date.now();
        const rec = { i, label: rows ? preview(rows[i - 1], 160) : '', status: 'ok', ms: 0, error: null };
        iterations.push(rec);
        let error = null;
        for (const b of body) {
          if (run.cancelled) break;
          try {
            await runNode(b, { i, n: total, loopId: node.id });
          } catch (e) {
            error = e;
            break;
          }
        }
        rec.ms = Date.now() - it0;
        if (run.cancelled) {
          rec.status = 'skipped';
          break;
        }
        done = i;
        const softNew = ctx.softFailures.length - softBefore;
        if (error || softNew) {
          rec.status = until && i < total ? 'retried' : 'failed';
          rec.error = error ? error.message : ctx.softFailures.slice(softBefore).join(' · ');
        }
        if (!error && !softNew) {
          passed++;
          progress();
          if (until) {
            succeeded = true;
            ctx.log('ok', `✓ ${name}: berhasil di percobaan ${i}/${total}`, node.id);
            break;
          }
          continue;
        }
        failed++;
        progress();
        const why = error ? error.message : `${softNew} verifikasi gagal`;
        if (until && i < total) {
          // belum berhasil: kegagalan percobaan ini tidak dihitung, coba lagi
          ctx.softFailures.splice(softBefore);
          for (const r of run.results) if (r.loopId === node.id && r.iteration === i && r.status === 'failed') r.status = 'retried';
          ctx.log('warn', `${name}: percobaan ${i}/${total} belum berhasil (${why}) — coba lagi${delay ? ` dalam ${delay} dtk` : ''}`, node.id);
          continue;
        }
        const msg = until ? `${name}: belum berhasil setelah ${total} percobaan (${why})` : `${name} putaran ${i}/${total}: ${why}`;
        if (stopOnFail) throw fail(msg);
        if (error) ctx.softFailures.push(msg);
        if (!until) ctx.log('error', `✕ ${msg} — lanjut ke putaran berikutnya`, node.id);
      }
    } finally {
      loopNow.iter = null;
    }
    if (run.cancelled) {
      finish('skipped');
      return;
    }
    const summary = until
      ? succeeded
        ? `berhasil di percobaan ${done}/${total}`
        : `belum berhasil setelah ${total} percobaan`
      : `${passed} lulus · ${failed} gagal dari ${total}`;
    const ok = until ? succeeded : failed === 0;
    finish(ok ? 'ok' : 'failed', { summary, ...(ok ? {} : { soft: true }) });
    ctx.log(ok ? 'ok' : 'error', `${ok ? '✓' : '✕'} ${name}: ${summary}`, node.id);
  };

  let order = [];
  try {
    loadWorkflowVars(wf, ctx, run, secrets);
    order = executionOrder(wf, run.startId);
    const start = run.startId && wf.nodes.find((n) => n.id === run.startId);
    ctx.log('info', `Mulai "${wf.name}"${start ? ` dari "${start.data?.name || 'Start'}"` : ''} — ${order.length} kartu`);
    if (run.scenarioVersion) ctx.log('info', `Skenario: ${run.scenarioVersion.label}`);
    if (!order.length) throw new Error('Tidak ada kartu untuk dijalankan');
    for (const node of order) {
      if (run.cancelled) break;
      if (node.type === 'loop') await runLoop(node);
      else await runNode(node);
    }
    if (run.cancelled) {
      run.status = 'stopped';
      ctx.log('warn', '⏹ Run dihentikan oleh pengguna');
    } else if (ctx.softFailures.length) {
      run.status = 'failed';
      ctx.log('error', `✕ Selesai dengan ${ctx.softFailures.length} verifikasi gagal:`);
      ctx.softFailures.forEach((f) => ctx.log('error', `   • ${f}`));
    } else {
      run.status = 'passed';
      ctx.log('ok', '✓ Semua kartu berhasil');
    }
  } catch (e) {
    if (run.cancelled) {
      run.status = 'stopped';
      ctx.log('warn', '⏹ Run dihentikan oleh pengguna');
    } else {
      run.status = 'failed';
      ctx.log('error', `✕ ${e.message}`);
    }
  }

  // kartu yang tidak sempat jalan karena run berhenti lebih awal
  const ran = new Set(run.results.map((r) => r.nodeId));
  for (const node of order) {
    if (!ran.has(node.id)) run.results.push({ nodeId: node.id, type: node.type, name: node.data?.name || node.type, status: 'skipped', ms: 0, error: null, summary: null, details: {} });
  }

  try {
    if (ctx.browser) await ctx.browser.close().catch(() => {});
    ctx.browser = null;
    // kartu Report yang tersambung ke kartu Start ini: selalu jalan paling akhir, berdasarkan hasil di atas
    const finals = reportCards(wf, run.startId);
    if (finals.length && !run.cancelled) {
      run.finishedAt = new Date().toISOString();
      for (const node of finals) {
        try {
          await runNode(node);
        } catch (e) {
          run.status = 'failed';
          ctx.log('error', `✕ ${e.message}`, node.id);
        }
      }
    }
    // kirim hasil ke TestRail (setelah report, supaya report bisa ikut dilampirkan); tidak pernah menggagalkan run
    if (run.testrailInvalid?.length) ctx.log('warn', `TestRail: "${run.testrailInvalid.join('", "')}" bukan case ID (contoh: C4076), dilewati`);
    if (run.testrailAuto && !run.cancelled) {
      run.finishedAt = new Date().toISOString();
      ctx.log('info', `▶ Kirim hasil ke TestRail (${run.testrailCases.map((c) => `C${c}`).join(', ')})`);
      let timer;
      try {
        await Promise.race([
          sendRunToTestRail(run, ctx.log, redact),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('TestRail tidak menjawab dalam 2 menit')), 120000);
          }),
        ]);
      } catch (e) {
        ctx.log('warn', `TestRail: hasil belum terkirim — ${String(e.message).replace(/\.+$/, '')}. Bisa dikirim ulang dari menu Report.`);
      } finally {
        clearTimeout(timer);
      }
    }
  } finally {
    run.finishedAt = new Date().toISOString();
    await fs.writeFile(path.join(runDir, 'run.json'), JSON.stringify(snapshot(run, 'events'), null, 2)).catch(() => {});
    emit(run, { type: 'done', status: run.status });
  }
}

/**
 * Variabel bawaan ({{hari_ini}}, {{run_id}}, …) dan variabel workflow (menu Variabel) diisi sebelum
 * kartu pertama. Variabel workflow diisi berurutan, jadi boleh memakai variabel bawaan dan variabel
 * di atasnya, juga dengan format: nama_file = TRF_{{hari_ini|tanggal:YYYYMMDD}}.
 */
function loadWorkflowVars(wf, ctx, run, secrets) {
  const profile = wf.profiles?.includes(wf.profile) ? wf.profile : '';
  Object.assign(ctx.vars, builtinValues({ runId: run.id, workflow: wf.name, profile }));
  const list = Array.isArray(wf.vars) ? wf.vars : [];
  const p = varProblems(list);
  if (p.length) throw new Error(`Variabel workflow belum benar: ${p.join(', ')}`);
  if (profile) ctx.log('info', `Profil lingkungan: ${profile}`);
  for (const v of list) {
    let value;
    try {
      value = interpolate(rawValue(v, profile), ctx.vars);
    } catch (e) {
      throw new Error(`Variabel workflow {{${v.name}}}: ${e.message}`);
    }
    if (v.secret) {
      if (value) secrets.push(value);
      ctx.vars[v.name] = value;
      ctx.log('info', `     {{${v.name}}} = •••••• (rahasia)`);
    } else ctx.setVar(v.name, value);
  }
}

/** Isian kolom Generate File yang benar-benar dipakai tiap jenis kolom. */
const VALUE_KINDS = new Set(['fixed', 'pattern', 'list']);
const TEXT_KINDS = new Set(['fixed', 'pattern']);

/**
 * Data kartu tanpa isian yang sedang tidak terlihat di form. Misalnya kolom yang diganti
 * dari "Teks / pola" ke "Dari variabel" masih menyimpan teks lamanya (supaya tidak hilang kalau
 * jenisnya dikembalikan); teks itu tidak boleh ikut dibaca saat run.
 */
function activeData(node) {
  if (node.type !== 'generate') return node.data;
  const d = { ...node.data };
  if (d.mode === 'manual') {
    d.columns = [];
  } else {
    d.manual = '';
    d.columns = (d.columns || []).map((c) => {
      const col = { ...c };
      if (!VALUE_KINDS.has(col.kind)) delete col.value;
      if (col.kind !== 'var') {
        delete col.varName;
        delete col.varColumn;
      }
      return col;
    });
  }
  return d;
}

/**
 * Isi kartu dengan {{ }} sudah diganti. Kecuali isi kolom teks Generate File: di sana {{ }} dibaca
 * per baris oleh datagen ({{urut}}, {{acak:6}}, {{nasabah.nama}} berbeda di setiap baris).
 */
function prepareData(node, vars) {
  const d = activeData(node);
  if (node.type !== 'generate') return interpolateDeep(d, vars);
  // isi kolom teks disisihkan dulu: {{id}} di sana merujuk kolom lain, bukan variabel, jadi tidak boleh diganti di sini
  const raw = (d.columns || []).map((c) => (TEXT_KINDS.has(c.kind) ? c.value : undefined));
  const out = interpolateDeep({ ...d, columns: (d.columns || []).map((c, i) => (raw[i] === undefined ? c : { ...c, value: '' })) }, vars);
  out.columns = (out.columns || []).map((c, i) => (raw[i] === undefined ? c : { ...c, value: raw[i] }));
  return out;
}

/**
 * Untuk variabel daftar/tabel: nama kolom, jumlah baris, dan 20 baris pertama.
 * Dipakai editor untuk pilihan kolom dan pratinjau kartu Generate File.
 */
function tableInfo(value) {
  const t = Array.isArray(value) || isTable(value) ? toRowTable(value) : null;
  if (!t) return {};
  const cell = (v) => (v === null || v === undefined ? v : typeof v === 'object' ? JSON.stringify(v).slice(0, 200) : typeof v === 'string' ? v.slice(0, 200) : v);
  return { columns: t.columns, count: t.rows.length, sample: t.rows.slice(0, 20).map((r) => r.map(cell)) };
}

/** Salinan data run tanpa EventEmitter (dan field lain yang disebut). */
function snapshot(run, ...omit) {
  const copy = { ...run };
  for (const k of ['emitter', 'ctx', 'abort', ...omit]) delete copy[k];
  return copy;
}

export async function getRun(id) {
  if (runs.has(id)) {
    return snapshot(runs.get(id));
  }
  try {
    return JSON.parse(await fs.readFile(path.join(dirs.runs, id, 'run.json'), 'utf8'));
  } catch {
    return null;
  }
}
