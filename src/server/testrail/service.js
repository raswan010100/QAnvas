// Integrasi TestRail per project: pengaturan koneksi, tes koneksi, cek case, dan kirim hasil run QAnvas.
// Kredensial disimpan di data/projects.json (tidak pernah dikirim ke browser).
import fs from 'node:fs/promises';
import path from 'node:path';
import { dirs, isSafeId } from '../store.js';
import { effectiveSetting, ownSettingAt, parseScope, setOwnSetting, testRailKeySources } from '../projects.js';
import { scopeOfRun } from '../run-scope.js';
import { parseCaseIds } from '@/shared/testrail';
import { testrail } from './client.js';

const MASK = '********';
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
const normUrl = (u) => String(u ?? '').trim().replace(/\/+$/, '').toLowerCase();

export const isTestRailConfigured = (c) => !!(c?.url && c?.user && c?.apiKey && c?.projectId);

/** Pengaturan TestRail yang berlaku di sebuah scope (project › folder › file), beserta asalnya. */
export async function readTestRail(scope) {
  const e = await effectiveSetting('testrail', scope);
  return { ...e.value, own: e.own, owner: e.owner.label, ownerScope: e.owner.scope, ownerLevel: e.owner.level };
}

/** Untuk disimpan: tanpa keterangan asal. */
const META = new Set(['own', 'owner', 'ownerScope', 'ownerLevel']);
const stored = (c) => Object.fromEntries(Object.entries(c).filter(([k]) => !META.has(k)));

/** Untuk browser: API key disamarkan. */
export const publicTestRail = (c) => ({ ...c, apiKey: c.apiKey ? MASK : '', configured: isTestRailConfigured(c) });

/**
 * Email + API key yang dipakai: MASK = yang tersimpan; reuseKeyFrom = milik project QAnvas lain di TestRail yang sama
 * (API key tidak pernah lewat browser); selain itu yang diketik.
 */
async function resolveCredentials(scope, input, prev, url) {
  if (input.reuseKeyFrom) {
    const src = (await testRailKeySources(String(scope))).find((x) => x.id === String(input.reuseKeyFrom));
    if (!src) throw bad('Sumber API key tidak ditemukan atau belum punya API key');
    if (src.url !== normUrl(url)) throw bad(`API key “${src.name}” untuk alamat lain; hanya bisa dipakai di ${src.url}`);
    const c = await ownSettingAt('testrail', src.id);
    return { user: c.user, apiKey: c.apiKey };
  }
  const user = String(input.user ?? '').trim();
  if (input.apiKey === MASK) return { user, apiKey: prev.apiKey };
  return { user, apiKey: String(input.apiKey ?? '').trim() };
}

/** "P12" / "S3" / "R45" / "12" → "12" */
function idOf(v, label) {
  const s = String(v ?? '').trim().replace(/^[A-Za-z]/, '');
  if (!s) return '';
  if (!/^\d{1,10}$/.test(s)) throw bad(`${label} harus berupa angka (misal 12)`);
  return s;
}

function cleanConfig(input, creds) {
  const url = String(input.url ?? '').trim().replace(/\/+$/, '');
  if (url && !/^https?:\/\//i.test(url)) throw bad('Alamat TestRail harus diawali http:// atau https://');
  const next = {
    url,
    ...creds,
    projectId: idOf(input.projectId, 'ID project'),
    suiteId: idOf(input.suiteId, 'ID suite'),
    runMode: input.runMode === 'existing' ? 'existing' : 'new',
    runId: idOf(input.runId, 'ID Test Run'),
    runName: String(input.runName ?? '').trim().slice(0, 80) || 'QAnvas',
    attach: input.attach !== false,
  };
  if (next.runMode === 'existing' && !next.runId) throw bad('Isi ID Test Run, atau pilih “Buat Test Run baru”');
  return next;
}

/** Simpan pengaturan TestRail milik scope ini; input.inherit = kembali ikut induk. */
export async function saveTestRail(scope, input) {
  const n = await parseScope(scope);
  if (input.inherit) {
    await setOwnSetting('testrail', n, undefined);
    return readTestRail(n);
  }
  const prev = stored(await readTestRail(n));
  const url = String(input.url ?? '').trim();
  // alamat dikosongkan = tidak terhubung ke TestRail (di tingkat ini dan di bawahnya yang ikut)
  if (!url) {
    await setOwnSetting('testrail', n, {});
    return readTestRail(n);
  }
  const next = cleanConfig(input, await resolveCredentials(scope, input, prev, url));
  if (!next.user || !next.apiKey) throw bad('Isi email dan API key TestRail');
  if (!next.projectId) throw bad('Pilih project TestRail (tekan “Tes koneksi” untuk melihat daftarnya)');
  await setOwnSetting('testrail', n, next);
  return readTestRail(n);
}

/** Tes koneksi dengan isian form (sebelum disimpan): akun, daftar project, suite, dan Test Run yang dipilih. */
export async function testTestRail(scope, input) {
  const prev = stored(await readTestRail(scope));
  const url = String(input.url ?? '').trim() || prev.url;
  if (!url) throw bad('Isi alamat TestRail dulu');
  const cfg = cleanConfig({ ...input, url, runMode: 'new' }, await resolveCredentials(scope, input, prev, url));
  if (!cfg.user || !cfg.apiKey) throw bad('Isi email dan API key TestRail dulu');
  const tr = testrail(cfg);
  const me = await tr.me();
  const projects = (await tr.projects()).filter((p) => !p.is_completed).map((p) => ({ id: p.id, name: p.name, suiteMode: p.suite_mode }));
  const out = { user: me?.name || me?.email || cfg.user, projects, project: null, suites: [], run: null };
  if (cfg.projectId) {
    const p = await tr.project(cfg.projectId);
    out.project = { id: p.id, name: p.name, suiteMode: p.suite_mode, url: p.url };
    // suite_mode 3 = banyak suite: Test Run baru wajib memilih suite
    out.suites = (await tr.suites(cfg.projectId)).map((s) => ({ id: s.id, name: s.name }));
  }
  const runId = idOf(input.runId, 'ID Test Run');
  if (input.runMode === 'existing' && runId) {
    const r = await tr.getRun(runId);
    out.run = { id: r.id, name: r.name, completed: !!r.is_completed, projectId: r.project_id, url: r.url };
  }
  return out;
}

/** Judul case untuk ditampilkan di kartu Start (maks. 20 case). */
export async function lookupCases(scope, text) {
  const cfg = await readTestRail(scope);
  if (!isTestRailConfigured(cfg)) throw bad('TestRail belum diatur untuk file ini (tombol TestRail di toolbar, atau klik kanan › Pengaturan di Explorer)');
  const { ids, invalid } = parseCaseIds(text);
  const tr = testrail(cfg);
  const cases = [];
  for (const id of ids.slice(0, 20)) {
    try {
      const c = await tr.getCase(id);
      cases.push({ id, title: c.title, ok: true, suiteId: c.suite_id });
    } catch (e) {
      cases.push({ id, title: '', ok: false, error: e.message });
    }
  }
  return { cases, invalid };
}

// ---------- kirim hasil ----------

const fmtSecs = (ms) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
};

function runMs(run) {
  const a = Date.parse(run.startedAt || ''), b = Date.parse(run.finishedAt || '');
  return Number.isFinite(a) && Number.isFinite(b) && b >= a ? b - a : 0;
}

/** Ringkasan untuk kolom komentar hasil di TestRail. */
function comment(run, redact) {
  const mark = { ok: '✓', failed: '✕', skipped: '–', retried: '↻' };
  const lines = [
    `QAnvas · ${run.workflowName}${run.scenarioVersion?.label ? ` · ${run.scenarioVersion.label}` : ''}`,
    `Status: ${run.status === 'passed' ? 'LULUS' : 'GAGAL'} · durasi ${fmtSecs(runMs(run))} · run ${run.id}`,
    '',
    ...(run.results || []).filter((r) => r.type !== 'start').map((r) => {
      const why = r.error || (r.status === 'failed' ? r.summary : '');
      return `${mark[r.status] || '•'} ${r.name}${r.ms >= 100 ? ` (${(r.ms / 1000).toFixed(1)} dtk)` : ''}${why ? ` — ${why}` : ''}`;
    }),
  ];
  return redact(lines.join('\n')).slice(0, 8000);
}

/** File bukti: report HTML/PDF (di folder tujuan atau folder run) + screenshot langkah yang gagal. */
async function evidence(run) {
  const runDir = path.join(dirs.runs, run.id);
  const out = [];
  for (const r of run.results || []) {
    if (r.type !== 'report' || !r.details?.files) continue;
    for (const f of r.details.files) out.push(path.join(r.details.dir || runDir, path.basename(f)));
  }
  try {
    for (const f of (await fs.readdir(runDir)).filter((n) => n.endsWith('-gagal.png')).slice(0, 5)) out.push(path.join(runDir, f));
  } catch {
    /* folder run tidak ada */
  }
  const ok = [];
  for (const f of out) {
    try {
      if ((await fs.stat(f)).isFile()) ok.push(f);
    } catch {
      /* file sudah tidak ada */
    }
  }
  return ok;
}

/**
 * Kirim hasil sebuah run QAnvas (selesai) ke TestRail: buat Test Run baru atau pakai yang sudah ada,
 * kirim status per case, lalu lampirkan bukti. Mengisi run.testrail dan mengembalikannya.
 */
export async function sendRunToTestRail(run, log = () => {}, redact = (s) => s) {
  const cases = Array.isArray(run.testrailCases) ? run.testrailCases.filter((n) => Number.isInteger(n)) : [];
  if (!cases.length) throw bad('Alur ini belum ditautkan ke case TestRail (isi “Case TestRail” di kartu Start)');
  if (run.status === 'running') throw bad('Run masih berjalan');
  if (run.status === 'stopped') throw bad('Run dihentikan, jadi hasilnya tidak dikirim ke TestRail');
  const cfg = await readTestRail(await scopeOfRun(run));
  if (!isTestRailConfigured(cfg)) throw bad('TestRail belum diatur untuk file ini (tombol TestRail di toolbar, atau klik kanan › Pengaturan di Explorer)');
  const tr = testrail(cfg);

  // status bisa dikustom per instance: cari berdasarkan nama sistem, cadangannya angka bawaan
  let statuses = [];
  try {
    statuses = await tr.statuses();
  } catch {
    /* pakai angka bawaan */
  }
  const passed = run.status === 'passed';
  const statusId = statuses.find((s) => s.name === (passed ? 'passed' : 'failed'))?.id ?? (passed ? 1 : 5);

  let trRun;
  if (cfg.runMode === 'existing') {
    trRun = await tr.getRun(cfg.runId);
    if (trRun.is_completed) throw bad(`Test Run R${cfg.runId} sudah ditutup di TestRail. Pilih run lain atau “Buat Test Run baru” di pengaturan TestRail.`);
    if (!trRun.include_all) {
      // case yang belum ada di run ditambahkan dulu supaya hasilnya bisa diterima
      const have = (await tr.tests(trRun.id)).map((t) => t.case_id);
      const missing = cases.filter((c) => !have.includes(c));
      if (missing.length) {
        await tr.updateRun(trRun.id, { case_ids: [...have, ...missing] });
        log('info', `TestRail: ${missing.map((c) => `C${c}`).join(', ')} ditambahkan ke Test Run R${trRun.id}`);
      }
    }
  } else {
    const when = new Date(run.startedAt || Date.now()).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    trRun = await tr.addRun(cfg.projectId, {
      name: `${cfg.runName || 'QAnvas'} · ${run.workflowName} · ${when}`,
      description: `Dijalankan otomatis oleh QAnvas (run ${run.id}).`,
      include_all: false,
      case_ids: cases,
      ...(cfg.suiteId ? { suite_id: Number(cfg.suiteId) } : {}),
    });
  }

  const text = comment(run, redact);
  const elapsed = fmtSecs(runMs(run));
  const added = await tr.addResultsForCases(trRun.id, cases.map((case_id) => ({ case_id, status_id: statusId, comment: text, elapsed })));

  // lampiran: gagal melampirkan tidak membatalkan hasil yang sudah terkirim
  let attached = 0;
  if (cfg.attach && Array.isArray(added)) {
    const files = await evidence(run);
    try {
      for (const res of added.slice(0, 10)) {
        for (const f of files) {
          await tr.attachToResult(res.id, f);
          attached++;
        }
      }
    } catch (e) {
      log('warn', `TestRail: lampiran tidak terkirim (${e.message}). Admin TestRail mungkin perlu mengizinkan pengeditan hasil tes di Site Settings.`);
    }
  }

  const url = trRun.url || `${cfg.url.replace(/\/+$/, '')}/index.php?/runs/view/${trRun.id}`;
  run.testrail = { runId: trRun.id, url, sentAt: new Date().toISOString(), cases, status: passed ? 'passed' : 'failed' };
  log('ok', `TestRail: hasil ${passed ? 'LULUS' : 'GAGAL'} terkirim untuk ${cases.map((c) => `C${c}`).join(', ')} di Test Run R${trRun.id}${attached ? ` (+${attached} lampiran)` : ''} → ${url}`);
  return run.testrail;
}

/** Kirim (ulang) hasil run yang sudah selesai, dari menu Report. */
export async function resendRun(runId) {
  if (!isSafeId(runId)) throw bad('Run tidak dikenal');
  const file = path.join(dirs.runs, runId, 'run.json');
  let run;
  try {
    run = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    throw Object.assign(new Error('Run tidak ditemukan'), { status: 404 });
  }
  const notes = [];
  const sent = await sendRunToTestRail(run, (lvl, msg) => notes.push({ level: lvl, msg }));
  await fs.writeFile(file, JSON.stringify(run, null, 2));
  return { ...sent, notes };
}

export { parseCaseIds };
