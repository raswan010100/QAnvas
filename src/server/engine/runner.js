// Menjalankan workflow: urutkan kartu mengikuti sambungan, eksekusi satu per satu,
// dan siarkan log ke browser lewat EventEmitter (diteruskan sebagai SSE).
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import { dirs, newId } from '../store.js';
import { problems } from '@/shared/validate';
import upload from './nodes/upload.js';
import scenario from './nodes/scenario.js';
import download from './nodes/download.js';
import generate from './nodes/generate.js';
import database from './nodes/database.js';
import readfile from './nodes/readfile.js';
import verify from './nodes/verify.js';
import api from './nodes/api.js';
import job from './nodes/job.js';
import { VAR_NAME, interpolate, interpolateDeep, resolveValue, preview, typeOf, isTable } from './vars.js';
import { toRowTable } from '@/shared/table';

const handlers = { start: async () => {}, upload, download, generate, database, scenario, readfile, verify, api, job };
// kartu ini menyisipkan {{variabel}} sendiri per langkah/query/kondisi (karena variabel bisa dibuat di tengah kartu)
const LAZY = new Set(['scenario', 'database', 'verify']);
// runId -> run, disimpan di globalThis supaya tetap satu walau modul dimuat ulang (hot reload / beberapa route)
export const runs = (globalThis.__qaflowRuns ??= new Map());

/** Urutan eksekusi: BFS dari kartu Start (atau kartu tanpa input jika tidak ada Start). */
export function executionOrder(wf) {
  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  let roots = wf.nodes.filter((n) => n.type === 'start');
  if (!roots.length) roots = wf.nodes.filter((n) => !wf.edges.some((e) => e.to === n.id));
  // 1) kartu yang terjangkau dari root
  const reach = new Set();
  const bfs = [...roots];
  while (bfs.length) {
    const n = bfs.shift();
    if (!n || reach.has(n.id)) continue;
    reach.add(n.id);
    wf.edges.filter((e) => e.from === n.id).forEach((e) => bfs.push(byId.get(e.to)));
  }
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
  return out;
}

export function startRun(wf) {
  const run = {
    id: newId(),
    workflowId: wf.id,
    workflowName: wf.name,
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    nodes: {},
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

function emit(run, event) {
  if (event.type === 'log') run.logs.push(event);
  if (event.type !== 'done') run.events.push(event);
  run.emitter.emit('event', event);
}

async function execute(run, wf) {
  const runDir = path.join(dirs.runs, run.id);
  await fs.mkdir(runDir, { recursive: true });
  const ctx = {
    runId: run.id,
    runDir,
    browser: null,
    context: null,
    log: (level, msg, nodeId) => emit(run, { type: 'log', t: Date.now(), level, msg, nodeId }),
    vars: {},
    softFailures: [],
  };
  ctx.interp = (s) => interpolate(s, ctx.vars);
  ctx.resolve = (s) => resolveValue(s, ctx.vars);
  ctx.setVar = (name, value, nodeId) => {
    const n = String(name || '').trim();
    if (!VAR_NAME.test(n)) throw new Error(`nama variabel "${n}" tidak valid (pakai huruf, angka, garis bawah; tidak diawali angka)`);
    ctx.vars[n] = value;
    const info = { type: typeOf(value), preview: preview(value, 300), ...tableInfo(value) };
    run.vars[n] = info;
    emit(run, { type: 'var', name: n, vtype: info.type, preview: info.preview, columns: info.columns, count: info.count, sample: info.sample });
    ctx.log('info', `     {{${n}}} = ${preview(value)}`, nodeId);
  };
  const setNode = (nodeId, status) => {
    run.nodes[nodeId] = status;
    emit(run, { type: 'node', nodeId, status });
  };

  try {
    const order = executionOrder(wf);
    ctx.log('info', `Mulai "${wf.name}" — ${order.length} kartu`);
    if (!order.length) throw new Error('Tidak ada kartu untuk dijalankan');
    for (const node of order) {
      setNode(node.id, 'running');
      ctx.log('info', `▶ ${node.data?.name || node.type}`, node.id);
      const p = problems(node);
      if (p.length) {
        setNode(node.id, 'failed');
        throw new Error(`Kartu "${node.data?.name}" belum lengkap: ${p.join(', ')}`);
      }
      const t0 = Date.now();
      let result;
      try {
        const live = LAZY.has(node.type) ? node : { ...node, data: interpolateDeep(node.data, ctx.vars) };
        const child = { ...ctx, log: (lvl, m) => ctx.log(lvl, m, node.id), setVar: (n, v) => ctx.setVar(n, v, node.id) };
        result = await handlers[node.type](live, child, ctx);
      } catch (e) {
        setNode(node.id, 'failed');
        throw e;
      }
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      if (result?.soft === 'failed') {
        setNode(node.id, 'failed');
        ctx.log('error', `✕ ${node.data?.name}: ${result.summary} — lanjut ke kartu berikutnya`, node.id);
        continue;
      }
      setNode(node.id, 'ok');
      ctx.log('ok', `✓ ${node.data?.name} selesai (${secs} dtk)`, node.id);
    }
    if (ctx.softFailures.length) {
      run.status = 'failed';
      ctx.log('error', `✕ Selesai dengan ${ctx.softFailures.length} verifikasi gagal:`);
      ctx.softFailures.forEach((f) => ctx.log('error', `   • ${f}`));
    } else {
      run.status = 'passed';
      ctx.log('ok', '✓ Semua kartu berhasil');
    }
  } catch (e) {
    run.status = 'failed';
    ctx.log('error', `✕ ${e.message}`);
  } finally {
    if (ctx.browser) await ctx.browser.close().catch(() => {});
    run.finishedAt = new Date().toISOString();
    await fs.writeFile(path.join(runDir, 'run.json'), JSON.stringify(snapshot(run, 'events'), null, 2)).catch(() => {});
    emit(run, { type: 'done', status: run.status });
  }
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
  for (const k of ['emitter', ...omit]) delete copy[k];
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
