// Penyimpanan workflow berbasis file JSON (semua file alur berformat .qanvas.json).
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { SECRET_FIELDS } from '@/shared/constants';
import { CURRENT_SYNTAX, upgradeWorkflow } from '@/shared/migrate';
import { QANVAS_EXT, isQanvasDocument, isQanvasFileName, notQanvasContentMessage, notQanvasFileMessage } from '@/shared/qanvas-file';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data');
export const dirs = {
  workflows: path.join(DATA_DIR, 'workflows'),
  uploads: path.join(DATA_DIR, 'uploads'),
  runs: path.join(DATA_DIR, 'runs'),
};
export const MASK = '********';

let readyPromise = null;
/** Pastikan folder data ada (dipanggil sekali, hasilnya diingat). */
export function ready() {
  readyPromise ??= Promise.all(Object.values(dirs).map((d) => fs.mkdir(d, { recursive: true }))).then(migrateWorkflowFiles);
  return readyPromise;
}

/** Penyimpanan lama <id>.json → <id>.qanvas.json (semua file alur QAnvas berformat .qanvas.json). */
async function migrateWorkflowFiles() {
  for (const f of await fs.readdir(dirs.workflows)) {
    if (!f.endsWith('.json') || f.endsWith(QANVAS_EXT)) continue;
    const id = f.slice(0, -'.json'.length);
    if (!isSafeId(id)) continue;
    const to = path.join(dirs.workflows, `${id}${QANVAS_EXT}`);
    try {
      await fs.access(to);
    } catch {
      await fs.rename(path.join(dirs.workflows, f), to).catch(() => {});
    }
  }
}

export const isSafeId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
export const newId = () => crypto.randomBytes(8).toString('hex');

// ---------- project ----------
/** Project bawaan: workflow lama (sebelum ada project) otomatis masuk ke sini. */
export const DEFAULT_PROJECT = 'default';
/** Wadah tersembunyi untuk file & folder di luar project (tampil di akar Explorer). */
export const LOOSE_PROJECT = 'loose';
/** Project tempat sebuah workflow berada. */
export const projectOf = (wf) => (isSafeId(wf?.project) ? wf.project : DEFAULT_PROJECT);

// ---------- folder (subproject) di dalam project ----------
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

/**
 * Folder workflow di dalam project, misal "Login/Valid" ("" = langsung di project).
 * Nama folder ikut menjadi folder di repo GitLab/GitHub, jadi karakter yang tidak bisa dipakai di nama file ditolak.
 */
export function normFolder(p) {
  const segs = String(p ?? '').split('/').map((s) => s.trim()).filter(Boolean);
  for (const s of segs) {
    if (s === '.' || s === '..' || /[\\:*?"<>|\x00-\x1f]/.test(s)) throw bad(`Nama folder “${s}” tidak bisa dipakai (hindari \\ : * ? " < > |)`);
    if (s.length > 60) throw bad('Nama folder terlalu panjang (maks. 60 karakter)');
  }
  if (segs.length > 8) throw bad('Folder terlalu dalam (maks. 8 tingkat)');
  return segs.join('/');
}

/** Folder sebuah workflow (nilai rusak dianggap langsung di project). */
export const folderOf = (wf) => {
  try {
    return normFolder(wf?.folder);
  } catch {
    return '';
  }
};

/** Apakah folder `f` sama dengan atau berada di dalam `parent`? */
export const inFolder = (f, parent) => f === parent || f.startsWith(`${parent}/`);

// ---------- folder & file di disk (dibuka dari komputer, seperti "Open Folder" di VS Code) ----------
// Project yang punya diskPath = folder di komputer: setiap file *.qanvas.json di dalamnya (termasuk subfolder)
// adalah satu workflow, subfolder = folder di Explorer. Perubahan langsung ditulis ke file itu, lengkap dengan
// isian rahasia (password, token, nilai variabel rahasia). File tunggal yang dibuka ("Buka file…") tampil di
// area di luar project dan tetap tersambung ke lokasinya.
// data/disk-index.json mencatat id ↔ lokasi file, plus hal yang tidak ikut ke file: tautan repo, tanggal dibuat,
// dan waktu terakhir QAnvas membaca/menulis file (untuk mendeteksi perubahan dari luar).

export const DISK_EXT = QANVAS_EXT;
const INDEX_FILE = path.join(DATA_DIR, 'disk-index.json');
const MAX_DEPTH = 8;
const MAX_FILES = 3000;

async function readJsonSafe(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Project folder-disk dari projects.json (dibaca langsung supaya store.js tidak bergantung pada projects.js). */
async function diskRoots() {
  const d = await readJsonSafe(path.join(DATA_DIR, 'projects.json'));
  return new Map((d?.projects || []).filter((p) => p.diskPath && isSafeId(p.id)).map((p) => [p.id, p.diskPath]));
}

export async function isDiskProject(projectId) {
  return (await diskRoots()).has(projectId);
}

let indexQueue = Promise.resolve();
/** Ubah disk-index.json berurutan (fn mengubah idx di tempat; nilai kembaliannya diteruskan). */
function withIndex(fn) {
  const job = indexQueue.then(async () => {
    const idx = (await readJsonSafe(INDEX_FILE)) || { files: {} };
    idx.files ||= {};
    const before = JSON.stringify(idx);
    const out = await fn(idx);
    if (JSON.stringify(idx) !== before) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(INDEX_FILE, JSON.stringify(idx, null, 2));
    }
    return out;
  });
  indexQueue = job.catch(() => {});
  return job;
}
const readIndex = async () => ((await readJsonSafe(INDEX_FILE)) || { files: {} }).files || {};

const posix = (p) => p.split(path.sep).join('/');
const safeFolder = (f) => {
  try {
    return normFolder(f) === f ? f : null;
  } catch {
    return null;
  }
};

/** Isi folder disk: file skenario (path relatif) dan semua subfolder yang namanya bisa dipakai di Explorer. */
async function walk(root) {
  const files = [];
  const folders = [];
  async function go(rel, depth) {
    let entries;
    try {
      entries = await fs.readdir(path.join(root, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (files.length >= MAX_FILES) return;
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (depth >= MAX_DEPTH || !safeFolder(r)) continue;
        folders.push(r);
        await go(r, depth + 1);
      } else if (e.isFile() && e.name.toLowerCase().endsWith(DISK_EXT)) {
        files.push(r);
      }
    }
  }
  await go('', 0);
  return { files, folders };
}

/**
 * Isi folder yang akan dibuka: jumlah file .qanvas.json (termasuk subfolder) dan apakah ada file lain.
 * File & folder tersembunyi (.git, .DS_Store, …) dan node_modules tidak dihitung.
 */
export async function inspectFolder(root) {
  const { files } = await walk(root);
  let other = false;
  async function look(dir, depth) {
    if (other || depth > MAX_DEPTH) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (other) return;
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      if (e.isDirectory()) await look(path.join(dir, e.name), depth + 1);
      else if (!e.name.toLowerCase().endsWith(QANVAS_EXT)) other = true;
    }
  }
  await look(root, 0);
  return { qanvas: files.length, other };
}

/** Subfolder di sebuah folder disk (untuk folder kosong di Explorer). */
export async function diskFolders(root) {
  return (await walk(root)).folders;
}

/** Cocokkan isi folder disk dengan disk-index: file baru diberi id, file yang hilang dilepas. */
async function syncDiskIndex() {
  const roots = await diskRoots();
  const found = new Map();
  for (const [project, root] of roots) found.set(project, new Set((await walk(root)).files));
  return withIndex(async (idx) => {
    const known = new Set();
    for (const [id, e] of Object.entries(idx.files)) {
      if (e.abs) {
        // file tunggal: lepas kalau sudah tidak ada
        try {
          await fs.access(e.abs);
        } catch {
          delete idx.files[id];
        }
        continue;
      }
      if (!roots.has(e.project) || !found.get(e.project)?.has(e.rel)) {
        delete idx.files[id];
        continue;
      }
      known.add(`${e.project}\0${e.rel}`);
    }
    for (const [project, rels] of found) {
      for (const rel of rels) if (!known.has(`${project}\0${rel}`)) idx.files[newId()] = { project, rel };
    }
    return { ...idx.files };
  });
}

/** Lokasi file disk sebuah workflow, atau null (workflow biasa di folder data). */
async function diskEntry(id, files) {
  const e = (files || (await readIndex()))[id];
  if (!e) return null;
  if (e.abs) return { ...e, file: e.abs, folder: '' };
  const root = (await diskRoots()).get(e.project);
  if (!root) return null;
  const folder = e.rel.includes('/') ? e.rel.slice(0, e.rel.lastIndexOf('/')) : '';
  return { ...e, file: path.join(root, ...e.rel.split('/')), root, folder };
}

const nameCache = new Map(); // path → { mtimeMs, name }
async function diskSummary(id, e) {
  let st;
  try {
    st = await fs.stat(e.file);
  } catch {
    return null;
  }
  let name = nameCache.get(e.file)?.mtimeMs === st.mtimeMs ? nameCache.get(e.file).name : null;
  if (name === null) {
    const doc = await readJsonSafe(e.file);
    name = typeof doc?.name === 'string' && doc.name.trim() ? doc.name : path.basename(e.file).replace(/\.qanvas\.json$|\.json$/i, '');
    nameCache.set(e.file, { mtimeMs: st.mtimeMs, name });
  }
  return { id, name, updatedAt: st.mtime.toISOString(), project: e.project, folder: e.folder, disk: e.abs ? 'file' : 'folder', path: e.file };
}

/** Isi file disk: alur lengkap termasuk rahasia (pilihan pengguna), tanpa catatan khusus aplikasi. */
function diskDocument(wf) {
  return {
    app: 'QAnvas',
    format: 1,
    syntax: wf.syntax ?? CURRENT_SYNTAX,
    name: wf.name,
    profiles: wf.profiles || [],
    profile: wf.profile || '',
    vars: wf.vars || [],
    nodes: (wf.nodes || []).map((n) => {
      const data = { ...(n.data || {}) };
      delete data._copyFrom;
      return { id: n.id, type: n.type, position: n.position || { x: 0, y: 0 }, data };
    }),
    edges: (wf.edges || []).map((e) => ({ from: e.from, to: e.to })),
  };
}

async function readDiskWorkflow(id, e) {
  let text, st;
  try {
    [text, st] = await Promise.all([fs.readFile(e.file, 'utf8'), fs.stat(e.file)]);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    throw Object.assign(new Error(`${notQanvasContentMessage(e.file, 'bukan JSON yang valid; mungkin sedang diedit di luar QAnvas')} Lokasi: ${e.file}`), { status: 422 });
  }
  if (!isQanvasDocument(doc)) throw Object.assign(new Error(`${notQanvasContentMessage(e.file)} Lokasi: ${e.file}`), { status: 422 });
  return upgradeWorkflow({
    id,
    project: e.project,
    folder: e.folder,
    name: typeof doc.name === 'string' && doc.name.trim() ? doc.name : path.basename(e.file).replace(/\.qanvas\.json$|\.json$/i, ''),
    nodes: doc.nodes,
    edges: Array.isArray(doc.edges) ? doc.edges : [],
    vars: Array.isArray(doc.vars) ? doc.vars : [],
    profiles: Array.isArray(doc.profiles) ? doc.profiles : [],
    profile: typeof doc.profile === 'string' ? doc.profile : '',
    syntax: doc.syntax ?? 1,
    createdAt: e.createdAt || st.birthtime?.toISOString?.() || st.mtime.toISOString(),
    updatedAt: st.mtime.toISOString(),
    ...(e.repo ? { repo: e.repo } : {}),
    disk: { path: e.file, kind: e.abs ? 'file' : 'folder' },
  });
}

/** Nama file yang belum dipakai di sebuah folder: nama.qanvas.json, nama-2.qanvas.json, … */
async function freeName(dir, base, except) {
  const stem = base.replace(/\.qanvas\.json$/i, '');
  for (let i = 1; i < 1000; i++) {
    const name = i === 1 ? `${stem}${DISK_EXT}` : `${stem}-${i}${DISK_EXT}`;
    const full = path.join(dir, name);
    if (except && path.resolve(full) === path.resolve(except)) return name;
    try {
      await fs.access(full);
    } catch {
      return name;
    }
  }
  throw new Error('Tidak bisa menentukan nama file baru');
}

const slugName = (name) =>
  `${
    String(name)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'workflow'
  }${DISK_EXT}`;

/**
 * Tulis workflow ke file disk. Lokasi mengikuti folder Explorer; renameFile = nama file ikut nama workflow.
 * Mengembalikan true kalau workflow ini memang tersimpan di disk.
 */
async function writeDisk(wf, { renameFile = false } = {}) {
  const roots = await diskRoots();
  const files = await readIndex();
  const cur = await diskEntry(wf.id, files);
  if (!cur && !roots.has(projectOf(wf))) return false;

  let target;
  let rel = null;
  if (cur?.abs) {
    if (folderOf(wf)) throw bad('File yang dibuka langsung dari disk tidak bisa dipindah ke folder');
    const dir = path.dirname(cur.abs);
    target = renameFile ? path.join(dir, await freeName(dir, slugName(wf.name), cur.abs)) : cur.abs;
  } else {
    const root = cur?.root || roots.get(projectOf(wf));
    const folder = folderOf(wf);
    const dir = path.join(root, ...(folder ? folder.split('/') : []));
    await fs.mkdir(dir, { recursive: true });
    const keep = cur && !renameFile && cur.folder === folder ? path.basename(cur.file) : null;
    const name = keep || (await freeName(dir, cur && !renameFile ? path.basename(cur.file) : slugName(wf.name), cur?.file));
    target = path.join(dir, name);
    rel = posix(path.relative(root, target));
  }
  if (cur && path.resolve(cur.file) !== path.resolve(target)) await fs.rename(cur.file, target);
  await fs.writeFile(target, `${JSON.stringify(diskDocument(wf), null, 2)}\n`);
  const st = await fs.stat(target);
  await withIndex((idx) => {
    const e = idx.files[wf.id] || { project: projectOf(wf) };
    if (rel !== null) e.rel = rel;
    if (e.abs) e.abs = target;
    e.createdAt = wf.createdAt || e.createdAt || new Date().toISOString();
    if (wf.repo) e.repo = wf.repo;
    else delete e.repo;
    e.knownMtime = st.mtimeMs;
    idx.files[wf.id] = e;
  });
  wf.disk = { path: target, kind: cur?.abs ? 'file' : 'folder' };
  return true;
}

/** Editor membuka file ini: catat versinya supaya perubahan dari luar QAnvas sesudahnya terdeteksi. */
export async function markDiskLoaded(id) {
  const e = await diskEntry(id);
  if (!e) return;
  try {
    const st = await fs.stat(e.file);
    await withIndex((idx) => {
      if (idx.files[id]) idx.files[id].knownMtime = st.mtimeMs;
    });
  } catch {
    /* file hilang: ditangani saat dibaca */
  }
}

/** File disk ini diubah di luar QAnvas sejak terakhir dibuka/disimpan? */
async function changedOutside(id) {
  const e = await diskEntry(id);
  if (!e?.knownMtime) return null;
  try {
    const st = await fs.stat(e.file);
    return st.mtimeMs > e.knownMtime + 1 ? e.file : null;
  } catch {
    return null;
  }
}

/** Buka satu file alur dari disk (tampil di area di luar project). Kembalikan id-nya. */
export async function openDiskFile(input) {
  const file = path.resolve(String(input ?? '').trim());
  let st;
  try {
    st = await fs.stat(file);
  } catch {
    throw bad('File tidak ditemukan');
  }
  if (!st.isFile()) throw bad('Yang dipilih bukan file');
  // hanya file .qanvas.json yang berisi alur QAnvas
  if (!isQanvasFileName(path.basename(file))) throw bad(notQanvasFileMessage(file));
  const doc = await readJsonSafe(file);
  if (!isQanvasDocument(doc)) throw bad(notQanvasContentMessage(file, doc ? 'tidak ada penanda app "QAnvas" atau daftar kartu' : 'bukan JSON yang valid'));
  const real = await fs.realpath(file);
  // file di dalam folder yang sudah dibuka: pakai yang sudah ada
  const files = await syncDiskIndex();
  for (const id of Object.keys(files)) {
    const e = await diskEntry(id, files);
    if (e && (await fs.realpath(e.file).catch(() => e.file)) === real) return { id, existed: true };
  }
  const id = newId();
  await withIndex((idx) => {
    idx.files[id] = { project: LOOSE_PROJECT, abs: real, createdAt: new Date().toISOString(), knownMtime: st.mtimeMs };
  });
  return { id, existed: false };
}

/** Tutup file tunggal yang dibuka dari disk (file-nya tidak dihapus). */
export async function closeDiskFile(id) {
  return withIndex((idx) => {
    if (!idx.files[id]?.abs) throw bad('Hanya file yang dibuka dari disk yang bisa ditutup');
    delete idx.files[id];
    return true;
  });
}

/** Folder disk ditutup (project dilepas): catatan file-nya dihapus, file di disk tetap ada. */
export async function forgetDiskProject(projectId) {
  return withIndex((idx) => {
    for (const [id, e] of Object.entries(idx.files)) if (e.project === projectId && !e.abs) delete idx.files[id];
  });
}

/** Folder di project disk diganti nama / dipindah (direktori sudah dipindah): perbarui catatan file di dalamnya. */
export async function diskFolderMoved(projectId, from, to) {
  return withIndex((idx) => {
    for (const e of Object.values(idx.files)) {
      if (e.project !== projectId || e.abs) continue;
      if (e.rel.startsWith(`${from}/`)) e.rel = `${to}${e.rel.slice(from.length)}`;
    }
  });
}

// ---------- workflow ----------
const wfPath = (id) => path.join(dirs.workflows, `${id}${QANVAS_EXT}`);

export async function listWorkflows() {
  await ready();
  const files = (await fs.readdir(dirs.workflows)).filter((f) => f.endsWith(QANVAS_EXT));
  const items = await Promise.all(
    files.map(async (f) => {
      const wf = JSON.parse(await fs.readFile(path.join(dirs.workflows, f), 'utf8'));
      return { id: wf.id, name: wf.name, updatedAt: wf.updatedAt, project: projectOf(wf), folder: folderOf(wf) };
    })
  );
  // file dari folder / file di disk
  const index = await syncDiskIndex();
  for (const id of Object.keys(index)) {
    const e = await diskEntry(id, index);
    const s = e && (await diskSummary(id, e));
    if (s) items.push(s);
  }
  return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getWorkflow(id) {
  if (!isSafeId(id)) return null;
  const disk = await diskEntry(id);
  if (disk) return readDiskWorkflow(id, disk);
  try {
    // workflow lama ({acak:13} di Pola) langsung diubah ke sintaks {{ }}
    await ready();
    return upgradeWorkflow(JSON.parse(await fs.readFile(wfPath(id), 'utf8')));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/** Versi untuk dikirim ke browser: setiap field rahasia (password, token, …) diganti MASK. */
// (wf.disk = lokasi file di komputer bila workflow dibuka dari disk)
export function toPublic(wf) {
  return {
    ...wf,
    project: projectOf(wf),
    folder: folderOf(wf),
    vars: (wf.vars || []).map((v) => (v.secret ? maskVar(v) : v)),
    nodes: wf.nodes.map((n) => {
      if (!n.data) return n;
      const data = { ...n.data };
      for (const k of SECRET_FIELDS) if (k in data) data[k] = data[k] ? MASK : '';
      return { ...n, data };
    }),
  };
}

/** Variabel rahasia: nilai bawaan dan nilai per profil diganti MASK. */
const maskVar = (v) => ({
  ...v,
  value: v.value ? MASK : '',
  values: Object.fromEntries(Object.entries(v.values || {}).map(([k, x]) => [k, x ? MASK : ''])),
});

/** Variabel workflow dari browser: MASK = pertahankan nilai lama (dicocokkan lewat nama). */
function cleanVars(input, prev) {
  const old = new Map((prev || []).map((v) => [v.name, v]));
  return (Array.isArray(input) ? input : []).slice(0, 500).map((v) => {
    const before = old.get(String(v.name));
    const keep = (x, prevX) => (x === MASK ? prevX || '' : String(x ?? ''));
    const values = Object.fromEntries(
      Object.entries(v.values && typeof v.values === 'object' ? v.values : {}).map(([k, x]) => [String(k), keep(x, before?.values?.[k])]),
    );
    return { name: String(v.name ?? '').trim(), value: keep(v.value, before?.value), values, secret: !!v.secret };
  });
}

const cleanProfiles = (p) => [...new Set((Array.isArray(p) ? p : []).map((x) => String(x).trim()).filter(Boolean))].slice(0, 20);

/**
 * Isian rahasia kartu asal untuk kartu hasil tempel. Kalau kartu asal sudah dihapus, isiannya kosong
 * dan harus diisi ulang.
 */
async function copiedSecret(id, saved, prevNodes, from, key) {
  if (!from || typeof from.node !== 'string') return '';
  const same = from.workflow === id || !from.workflow;
  const source = same ? saved.get(from.node) || prevNodes.get(from.node) : (await getWorkflow(String(from.workflow)))?.nodes.find((x) => x.id === from.node);
  return source?.data?.[key] || '';
}

/** Simpan workflow. Rahasia diisi langsung di kartu; MASK berarti pertahankan nilai lama. */
export async function saveWorkflow(id, input) {
  await ready();
  // tanpa keterangan sintaks dianggap sudah baru; syntax: 1 (misal file lama) dikonversi dulu
  if (input.syntax !== undefined && input.syntax < CURRENT_SYNTAX) input = upgradeWorkflow(input);
  const prev = await getWorkflow(id);
  // file di disk diubah program lain sejak dibuka di sini: jangan ditimpa diam-diam
  const outside = prev?.disk ? await changedOutside(id) : null;
  if (outside) {
    throw Object.assign(new Error(`File “${outside}” diubah di luar QAnvas. Muat ulang halaman untuk memakai versi terbaru (perubahan di kanvas sejak itu belum tersimpan).`), { status: 409 });
  }
  const prevNodes = new Map((prev?.nodes || []).map((n) => [n.id, n]));
  const nodes = [];
  const saved = new Map(); // kartu yang sudah diproses di penyimpanan ini (salinan dari salinan yang belum tersimpan)
  for (const n of input.nodes || []) {
    const data = { ...(n.data || {}) };
    // kartu hasil copy-paste: _copyFrom menunjuk kartu asal (boleh di workflow lain)
    const copied = data._copyFrom;
    delete data._copyFrom;
    for (const k of SECRET_FIELDS) {
      if (data[k] !== MASK) continue;
      const own = prevNodes.get(n.id);
      data[k] = own ? own.data?.[k] || '' : (await copiedSecret(id, saved, prevNodes, copied, k)) || '';
    }
    saved.set(String(n.id), { data });
    nodes.push({ id: String(n.id), type: n.type, position: n.position || { x: 0, y: 0 }, data });
  }
  const wf = {
    id,
    // project ditetapkan saat workflow dibuat; setelah itu tidak berubah lewat simpan biasa
    project: prev ? projectOf(prev) : projectOf(input),
    // folder diubah lewat Explorer (patchWorkflow), bukan lewat simpan otomatis
    folder: prev ? folderOf(prev) : normFolder(input.folder),
    name: String(input.name || 'Workflow tanpa nama').slice(0, 120),
    nodes,
    edges: (input.edges || []).map((e) => ({ from: String(e.from), to: String(e.to) })),
    vars: cleanVars(input.vars, prev?.vars),
    profiles: cleanProfiles(input.profiles),
    profile: String(input.profile || ''),
    syntax: CURRENT_SYNTAX,
    createdAt: prev?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    // keterkaitan dengan repo bersama hanya diatur server (panel Repository), tidak dari browser
    ...(prev?.repo ? { repo: prev.repo } : {}),
  };
  await writeStore(wf);
  return wf;
}

/** Simpan ke file disk (folder/file yang dibuka dari komputer) atau ke folder data aplikasi. */
async function writeStore(wf, opts) {
  if (await writeDisk(wf, opts)) return wf;
  const { disk: _disk, ...plain } = wf; // eslint-disable-line @typescript-eslint/no-unused-vars
  await fs.writeFile(wfPath(wf.id), JSON.stringify(plain, null, 2));
  return wf;
}

/** Tulis workflow apa adanya (dipakai sinkronisasi repo; rahasia sudah berupa nilai asli, bukan MASK). */
export async function writeWorkflowRaw(wf) {
  await ready();
  if (!isSafeId(wf.id)) throw new Error('id workflow tidak valid');
  return writeStore(wf);
}

/** Hapus workflow. File dari disk ikut dihapus dari disk. */
export async function deleteWorkflow(id) {
  if (!isSafeId(id)) return false;
  const disk = await diskEntry(id);
  if (disk) {
    await fs.rm(disk.file, { force: true });
    await withIndex((idx) => {
      delete idx.files[id];
    });
    return true;
  }
  await fs.rm(wfPath(id), { force: true });
  return true;
}

/** Ganti nama dan/atau pindahkan workflow ke folder lain di project yang sama (dari Explorer). */
export async function patchWorkflow(id, { name, folder } = {}) {
  const wf = await getWorkflow(id);
  if (!wf) return null;
  if (name !== undefined) {
    const n = String(name).trim().slice(0, 120);
    if (!n) throw bad('Nama file wajib diisi');
    wf.name = n;
  }
  if (folder !== undefined) wf.folder = normFolder(folder);
  wf.updatedAt = new Date().toISOString();
  // file di disk: nama file ikut nama baru, lokasi ikut folder
  return writeStore(wf, { renameFile: name !== undefined });
}

/** Pindahkan semua workflow di folder `from` (beserta subfoldernya) ke `to`, di satu project. */
export async function moveFolderWorkflows(project, from, to) {
  // folder di disk dipindah langsung sebagai direktori (projects.js)
  if (await isDiskProject(project)) return 0;
  const list = (await listWorkflows()).filter((w) => w.project === project && inFolder(w.folder, from));
  for (const w of list) {
    const wf = await getWorkflow(w.id);
    if (!wf) continue;
    wf.folder = to + folderOf(wf).slice(from.length);
    await writeWorkflowRaw(wf);
  }
  return list.length;
}
