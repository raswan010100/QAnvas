// Arsip report: menyalin file report hasil run ke folder pilihan di komputer, dan
// mendaftar semua run yang punya report untuk dipilih. Folder tujuan diatur per project, folder, atau file
// (yang tidak mengatur sendiri ikut induknya; lihat projects.js).
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { DEFAULT_PROJECT, dirs, isSafeId, listWorkflows } from './store.js';
import { effectiveSetting, parseScope, setOwnSetting } from './projects.js';
import { scopeOfRun } from './run-scope.js';

/** Folder tujuan report yang berlaku di sebuah scope, beserta asalnya. */
export async function readReportSettings(scope) {
  const e = await effectiveSetting('report', scope);
  return { archiveDir: e.value, own: e.own, owner: e.owner.label, ownerScope: e.owner.scope, ownerLevel: e.owner.level, projectId: e.node.project };
}

/** Untuk browser. */
export const publicReportSettings = (s) => ({
  archiveDir: s.archiveDir || '',
  own: !!s.own,
  owner: s.owner || '',
  ownerScope: s.ownerScope || '',
  ownerLevel: s.ownerLevel || 'project',
});

/** Simpan folder report milik scope ini; input.inherit = kembali ikut induk. */
export async function saveReportSettings(scope, input) {
  const n = await parseScope(scope);
  if (input?.inherit) {
    await setOwnSetting('report', n, undefined);
    return readReportSettings(n);
  }
  const archiveDir = String(input?.archiveDir ?? '').trim();
  if (archiveDir) {
    let st;
    try {
      st = await fs.stat(archiveDir);
    } catch {
      throw Object.assign(new Error('Folder tujuan tidak ditemukan di komputer ini'), { status: 400 });
    }
    if (!st.isDirectory()) throw Object.assign(new Error('Path tujuan bukan folder'), { status: 400 });
  }
  await setOwnSetting('report', n, archiveDir);
  return readReportSettings(n);
}

/**
 * Project sebuah run: dicatat saat run dimulai; run lama (sebelum ada project) dicari lewat workflow-nya,
 * dan kalau workflow-nya sudah dihapus masuk Default.
 */
async function runProjectResolver() {
  const byWorkflow = new Map((await listWorkflows()).map((w) => [w.id, w.project]));
  return (run) => (isSafeId(run?.project) ? run.project : byWorkflow.get(run?.workflowId) || DEFAULT_PROJECT);
}

/**
 * Apakah folder tujuan report project ini siap dipakai (sudah ditentukan, ada, dan berupa folder)?
 * Dicek sebelum run dimulai. Kalau pemeriksaan menggantung (misal izin folder di macOS), run tetap boleh jalan:
 * kartu Report sendiri yang menangani (jatuh ke folder app dengan peringatan).
 */
export async function checkReportDir(scope) {
  const { archiveDir: dir, owner } = await readReportSettings(scope);
  if (!dir) return { ok: false, reason: 'unset', dir: '', owner };
  let timer;
  try {
    const st = await Promise.race([
      fs.stat(dir),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), 8000);
      }),
    ]);
    return st.isDirectory() ? { ok: true, dir } : { ok: false, reason: 'notdir', dir };
  } catch (e) {
    if (e?.code === 'TIMEOUT') return { ok: true, dir };
    return { ok: false, reason: 'missing', dir };
  } finally {
    clearTimeout(timer);
  }
}

/** Semua run milik project ini yang punya kartu Report dengan file hasil. Terbaru dulu. */
export async function listReportRuns(scope) {
  const pid = (await parseScope(scope)).project;
  const projectOfRun = await runProjectResolver();
  let ids;
  try {
    ids = await fs.readdir(dirs.runs);
  } catch {
    return [];
  }
  const runs = [];
  for (const id of ids) {
    if (!isSafeId(id)) continue;
    try {
      const run = JSON.parse(await fs.readFile(path.join(dirs.runs, id, 'run.json'), 'utf8'));
      const rep = (run.results || []).find((r) => r.type === 'report' && r.details?.files?.length);
      if (!rep || projectOfRun(run) !== pid) continue;
      runs.push({
        id: run.id || id,
        workflowName: run.workflowName || 'Workflow',
        status: run.status || 'unknown',
        startedAt: run.startedAt || null,
        finishedAt: run.finishedAt || null,
        files: rep.details.files,
        // lokasi report: folder tujuan (jika sudah disimpan ke sana) atau null = masih di folder app
        dir: rep.details.dir || null,
        inArchive: !!rep.details.inArchive,
        // TestRail: case yang ditautkan & catatan pengiriman
        testrailCases: Array.isArray(run.testrailCases) ? run.testrailCases : [],
        testrail: run.testrail || null,
      });
    } catch {
      // run.json belum ada / rusak: lewati
    }
  }
  runs.sort((a, b) => String(b.finishedAt || b.startedAt || '').localeCompare(String(a.finishedAt || a.startedAt || '')));
  return runs;
}

export const sanitize = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'report';

/** Nama subfolder report di dalam folder arsip — dipakai saat run (report.js) dan saat simpan manual. */
export const reportDirName = (workflowName, runId, dateIso) => {
  const date = String(dateIso || '').slice(0, 10);
  return `${sanitize(workflowName)}${date ? `_${date}` : ''}_${runId}`;
};

/** Lokasi file report sebuah run: dari folder tujuan (details.dir) bila ada, jika tidak dari folder run. */
export async function reportFilePath(runId, name) {
  if (!isSafeId(runId)) return null;
  const bn = path.basename(name);
  if (bn !== name || bn.startsWith('.')) return null;
  const runDir = path.join(dirs.runs, runId);
  try {
    const run = JSON.parse(await fs.readFile(path.join(runDir, 'run.json'), 'utf8'));
    const rep = (run.results || []).find((r) => r.type === 'report' && r.details?.files);
    const dir = rep?.details?.dir;
    if (dir) {
      const p = path.join(dir, bn);
      await fs.access(p);
      return p;
    }
  } catch {
    /* tidak ada di folder tujuan: coba folder run */
  }
  const p = path.join(runDir, bn);
  try {
    await fs.access(p);
    return p;
  } catch {
    return null;
  }
}

/** Drive yang tersedia di Windows (C:\, D:\, …) untuk tombol root di penjelajah folder. */
async function windowsDrives() {
  const out = [];
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const root = `${L}:\\`;
    try {
      await fs.access(root);
      out.push(root);
    } catch {
      /* drive tak ada */
    }
  }
  return out.length ? out : ['C:\\'];
}

/** Jelajah folder di komputer tempat app berjalan — untuk pemilih folder berbasis klik di browser. */
export async function browseDirs(input) {
  const home = os.homedir();
  let dir = String(input ?? '').trim();
  dir = dir ? path.resolve(dir) : home;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (e) {
    throw new Error(`Folder tidak bisa dibuka: ${e?.code || e?.message || e}`);
  }
  const dirs = [];
  for (const e of entries) {
    let isDir = false;
    try {
      isDir = e.isDirectory();
      if (e.isSymbolicLink()) isDir = (await fs.stat(path.join(dir, e.name))).isDirectory();
    } catch {
      isDir = false;
    }
    if (isDir && !e.name.startsWith('.')) dirs.push({ name: e.name, path: path.join(dir, e.name) });
  }
  dirs.sort((a, b) => a.name.localeCompare(b.name));
  const parent = path.dirname(dir);
  const roots = process.platform === 'win32' ? await windowsDrives() : ['/'];
  return { path: dir, home, parent: parent === dir ? null : parent, dirs, roots, sep: path.sep };
}

/** Salin file report sebuah run ke folder arsip, lalu catat lokasinya di run.json. */
export async function saveRunReport(runId) {
  if (!isSafeId(runId)) throw new Error('Run tidak dikenal');
  // folder tujuan milik project run ini (dibaca dari run.json di bawah)
  let run;
  try {
    run = JSON.parse(await fs.readFile(path.join(dirs.runs, runId, 'run.json'), 'utf8'));
  } catch {
    throw new Error('Report run ini tidak ditemukan');
  }
  const { archiveDir } = await readReportSettings(await scopeOfRun(run));
  if (!archiveDir) throw new Error('Folder arsip belum diatur — atur dulu di menu Report');
  try {
    const st = await fs.stat(archiveDir);
    if (!st.isDirectory()) throw new Error('bukan folder');
  } catch {
    throw new Error('Folder arsip tidak ditemukan — atur ulang di menu Report');
  }
  const runDir = path.join(dirs.runs, runId);
  const runJson = path.join(runDir, 'run.json');
  const rep = (run.results || []).find((r) => r.type === 'report' && r.details?.files?.length);
  if (!rep) throw new Error('Run ini tidak punya report');
  const dest = path.join(archiveDir, reportDirName(run.workflowName, runId, run.finishedAt || run.startedAt));
  await fs.mkdir(dest, { recursive: true });
  // sumber: folder tujuan lama (jika sudah pernah) atau folder run
  const srcDir = rep.details.dir || runDir;
  const copied = [];
  for (const name of rep.details.files) {
    const bn = path.basename(name);
    try {
      const src = path.join(srcDir, bn);
      if (path.resolve(src) !== path.resolve(dest, bn)) await fs.copyFile(src, path.join(dest, bn));
      copied.push(bn);
    } catch {
      // file hilang: lewati
    }
  }
  if (!copied.length) throw new Error('File report tidak ada (mungkin sudah dihapus)');
  // catat lokasi baru di run.json supaya daftar & tombol buka memakai folder tujuan
  rep.details.dir = dest;
  rep.details.inArchive = true;
  await fs.writeFile(runJson, JSON.stringify(run, null, 2)).catch(() => {});
  return { path: dest, files: copied };
}
