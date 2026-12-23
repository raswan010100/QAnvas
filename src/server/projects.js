// Project = kumpulan workflow dengan koneksi repo (GitLab/GitHub) dan folder report sendiri.
// Disimpan di data/projects.json (berisi token, jadi hanya bisa dibaca pemilik file).
// Pertama kali dipakai: pengaturan lama (data/repo.json, data/reports.json) dan semua workflow yang ada
// otomatis menjadi project "Default", jadi tidak ada yang hilang.
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, DEFAULT_PROJECT, LOOSE_PROJECT, inspectFolder, diskFolderMoved, diskFolders, folderOf, forgetDiskProject, getWorkflow, inFolder, isSafeId, listWorkflows, moveFolderWorkflows, newId, normFolder, projectOf } from './store.js';

export { DEFAULT_PROJECT, LOOSE_PROJECT };

const looseProject = () => ({ id: LOOSE_PROJECT, name: 'Di luar project', createdAt: new Date().toISOString(), repo: { ...REPO_DEFAULTS }, reportDir: '' });

const FILE = path.join(DATA_DIR, 'projects.json');
export const REPO_DEFAULTS = { provider: 'gitlab', url: '', project: '', branch: 'main', folder: 'workflows', token: '' };
export const TESTRAIL_DEFAULTS = { url: '', user: '', apiKey: '', projectId: '', suiteId: '', runMode: 'new', runId: '', runName: 'QAnvas', attach: true };

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function write(d) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(d, null, 2), { mode: 0o600 });
}

/** Isi projects.json; dibuat dari pengaturan lama kalau belum ada. */
async function load() {
  const d = await readJson(FILE);
  if (d && Array.isArray(d.projects) && d.projects.length) {
    // project bawaan selalu ada (workflow tanpa project masuk ke sini)
    if (!d.projects.some((p) => p.id === DEFAULT_PROJECT)) {
      d.projects.unshift({ id: DEFAULT_PROJECT, name: 'Default', createdAt: new Date().toISOString(), repo: { ...REPO_DEFAULTS }, reportDir: '' });
    }
    // file & folder di luar project disimpan di wadah tersembunyi ini
    if (!d.projects.some((p) => p.id === LOOSE_PROJECT)) d.projects.push(looseProject());
    return d;
  }
  const oldRepo = await readJson(path.join(DATA_DIR, 'repo.json'));
  const oldReports = await readJson(path.join(DATA_DIR, 'reports.json'));
  const fresh = {
    projects: [
      {
        id: DEFAULT_PROJECT,
        name: 'Default',
        createdAt: new Date().toISOString(),
        repo: { ...REPO_DEFAULTS, ...(oldRepo || {}) },
        reportDir: oldReports?.archiveDir || '',
      },
      looseProject(),
    ],
  };
  await write(fresh);
  return fresh;
}

// perubahan dijalankan berurutan supaya dua simpanan bersamaan tidak saling menimpa
let queue = Promise.resolve();
function update(fn) {
  const job = queue.then(async () => {
    const d = await load();
    const out = await fn(d);
    await write(d);
    return out;
  });
  queue = job.catch(() => {});
  return job;
}

const notFound = () => Object.assign(new Error('Project tidak ditemukan'), { status: 404 });
const cleanName = (n) => String(n ?? '').trim().slice(0, 60);

const repoLabel = (r) => (r?.url && r?.project ? `${r.provider === 'github' ? 'GitHub' : 'GitLab'} · ${r.project}` : '');

/** Untuk browser: tanpa token. */
export const publicProject = (p, count = 0) => ({
  id: p.id,
  name: p.name,
  createdAt: p.createdAt || null,
  workflows: count,
  repo: repoLabel(p.repo),
  repoConfigured: !!(p.repo?.url && p.repo?.project && p.repo?.token),
  testrail: p.testrail?.url && p.testrail?.projectId ? `TestRail · P${p.testrail.projectId}` : '',
  isDefault: p.id === DEFAULT_PROJECT,
  /** wadah file & folder di luar project: tidak tampil sebagai project, isinya di akar Explorer */
  loose: p.id === LOOSE_PROJECT,
  /** folder yang dibuat lewat Explorer (termasuk yang masih kosong); folder disk: subfolder di disk */
  folders: Array.isArray(p.folders) ? p.folders : [],
  /** folder di komputer yang dibuka sebagai project ("Buka folder…"); kosong = project biasa */
  disk: p.diskPath || '',
  reportDir: p.reportDir || '',
  /** folder & file yang punya pengaturan sendiri: { "<folder atau id file>": ["repo" | "testrail" | "report", …] } */
  customFolders: customOf(p.folderSettings),
  customFiles: customOf(p.fileSettings),
});

export async function listProjects() {
  const [d, wfs] = await Promise.all([load(), listWorkflows()]);
  const counts = new Map();
  for (const w of wfs) counts.set(w.project, (counts.get(w.project) || 0) + 1);
  return Promise.all(
    d.projects.map(async (p) => {
      const pub = publicProject(p, counts.get(p.id) || 0);
      // folder disk: subfolder langsung dari disk (termasuk yang kosong)
      if (p.diskPath) pub.folders = await diskFolders(p.diskPath);
      return pub;
    }),
  );
}

export async function getProject(id) {
  const d = await load();
  return d.projects.find((p) => p.id === id) || null;
}

/** id project dari permintaan browser; kosong = Default, tidak dikenal = galat 404. */
export async function resolveProject(id) {
  if (id === undefined || id === null || id === '') return DEFAULT_PROJECT;
  if (!isSafeId(String(id)) || !(await getProject(String(id)))) throw notFound();
  return String(id);
}

export async function createProject(name) {
  const n = cleanName(name);
  if (!n) throw Object.assign(new Error('Nama project wajib diisi'), { status: 400 });
  return update((d) => {
    if (d.projects.some((p) => p.id !== LOOSE_PROJECT && p.name.toLowerCase() === n.toLowerCase())) throw Object.assign(new Error(`Project “${n}” sudah ada`), { status: 409 });
    const p = { id: newId(), name: n, createdAt: new Date().toISOString(), repo: { ...REPO_DEFAULTS }, reportDir: '' };
    d.projects.push(p);
    return publicProject(p);
  });
}

export async function renameProject(id, name) {
  const n = cleanName(name);
  if (!n) throw Object.assign(new Error('Nama project wajib diisi'), { status: 400 });
  if (id === LOOSE_PROJECT) throw Object.assign(new Error('Area di luar project tidak bisa diganti namanya'), { status: 400 });
  return update((d) => {
    const p = d.projects.find((x) => x.id === id);
    if (!p) throw notFound();
    if (d.projects.some((x) => x.id !== id && x.id !== LOOSE_PROJECT && x.name.toLowerCase() === n.toLowerCase())) throw Object.assign(new Error(`Project “${n}” sudah ada`), { status: 409 });
    p.name = n;
    return publicProject(p);
  });
}

/** Hapus project yang sudah kosong (tanpa workflow). Project Default tidak bisa dihapus. */
export async function deleteProject(id) {
  if (id === DEFAULT_PROJECT) throw Object.assign(new Error('Project Default tidak bisa dihapus (boleh diganti namanya)'), { status: 400 });
  if (id === LOOSE_PROJECT) throw Object.assign(new Error('Area di luar project tidak bisa dihapus'), { status: 400 });
  // folder disk: “Tutup folder” — dilepas dari QAnvas, file di disk tidak disentuh
  const target = await getProject(id);
  if (target?.diskPath) {
    await update((d) => {
      d.projects = d.projects.filter((x) => x.id !== id);
    });
    await forgetDiskProject(id);
    return true;
  }
  const used = (await listWorkflows()).filter((w) => w.project === id).length;
  if (used) throw Object.assign(new Error(`Project ini masih berisi ${used} workflow. Hapus dulu workflow-nya.`), { status: 409 });
  return update((d) => {
    const i = d.projects.findIndex((x) => x.id === id);
    if (i < 0) throw notFound();
    d.projects.splice(i, 1);
    return true;
  });
}

// ---------- buka folder dari komputer ----------

/**
 * Buka folder di komputer sebagai project (seperti "Open Folder" di VS Code). File *.qanvas.json di dalamnya
 * menjadi file alur; perubahan langsung ditulis ke folder itu. Folder yang sudah dibuka: project yang sama.
 */
export async function openFolder(input) {
  const dir = path.resolve(String(input ?? '').trim());
  let st;
  try {
    st = await fs.stat(dir);
  } catch {
    throw Object.assign(new Error('Folder tidak ditemukan di komputer ini'), { status: 400 });
  }
  if (!st.isDirectory()) throw Object.assign(new Error('Yang dipilih bukan folder'), { status: 400 });
  const real = await fs.realpath(dir);
  const data = await fs.realpath(DATA_DIR).catch(() => path.resolve(DATA_DIR));
  const inside = (a, b) => a === b || a.startsWith(b + path.sep);
  if (real === path.parse(real).root || inside(real, data) || inside(data, real)) {
    throw Object.assign(new Error(`Folder ini tidak bisa dibuka sebagai project: folder sistem, atau berisi / berada di dalam folder data aplikasi QAnvas (${data}).`), { status: 400 });
  }
  // hanya folder berisi file .qanvas.json, atau folder kosong untuk memulai project baru
  const { qanvas, other } = await inspectFolder(real);
  if (!qanvas && other) {
    throw Object.assign(
      new Error(`Folder “${path.basename(real)}” tidak bisa dibuka: tidak ada file berformat .qanvas.json di dalamnya. Pilih folder yang berisi file .qanvas.json, atau folder kosong untuk memulai project baru.`),
      { status: 400 },
    );
  }
  return update(async (d) => {
    const same = d.projects.find((p) => p.diskPath && p.diskPath === real);
    if (same) return { ...publicProject(same), existed: true };
    // folder yang sudah dibuka dan folder ini saling berisi: file yang sama akan tampil dua kali
    const nested = d.projects.find((p) => p.diskPath && (real.startsWith(p.diskPath + path.sep) || p.diskPath.startsWith(real + path.sep)));
    if (nested) throw Object.assign(new Error(`Folder ini bertumpuk dengan folder project “${nested.name}” (${nested.diskPath}) yang sudah dibuka. Tutup dulu project itu.`), { status: 409 });
    const base = path.basename(real) || real;
    let name = base;
    for (let i = 2; d.projects.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) name = `${base} (${i})`;
    const p = { id: newId(), name: name.slice(0, 60), createdAt: new Date().toISOString(), diskPath: real, repo: { ...REPO_DEFAULTS }, reportDir: '' };
    d.projects.push(p);
    return { ...publicProject(p), existed: false };
  });
}

// ---------- pengaturan bertingkat: project › folder › file ----------
// Repository (GitLab/GitHub), TestRail, dan folder report bisa diatur di project, di folder (subproject),
// atau di satu file. Yang tidak diatur sendiri ikut induk terdekat: file → folder terdalam → … → project.
//
// Alamat sebuah tingkat ("scope", dipakai di ?project=… pada route):
//   <idProject>              project
//   f:<idProject>:<folder>   folder, misal f:abc123:Login/Valid
//   w:<idWorkflow>           file (workflow)
// Pengaturan folder & file disimpan di project (p.folderSettings / p.fileSettings), bukan di file workflow,
// supaya token tidak ikut terekspor atau terkirim ke repo.

/** Jenis pengaturan → nama kunci di penyimpanan dan nilai bawaan. */
const KINDS = {
  repo: { key: 'repo', empty: () => ({ ...REPO_DEFAULTS }), fill: (v) => ({ ...REPO_DEFAULTS, ...(v || {}) }) },
  testrail: { key: 'testrail', empty: () => ({ ...TESTRAIL_DEFAULTS }), fill: (v) => ({ ...TESTRAIL_DEFAULTS, ...(v || {}) }) },
  report: { key: 'reportDir', empty: () => '', fill: (v) => (typeof v === 'string' ? v : '') },
};
const KIND_LABEL = { repo: 'Repository', testrail: 'TestRail', report: 'folder report' };

const kindOf = (k) => {
  const def = KINDS[k];
  if (!def) throw Object.assign(new Error(`Jenis pengaturan tidak dikenal: ${k}`), { status: 400 });
  return def;
};

/** Kunci node: "p" (project), "f:<folder>", "w:<id>". */
export const nodeKey = (n) => (n.file ? `w:${n.file}` : n.folder ? `f:${n.folder}` : 'p');
/** Alamat scope dari node, untuk browser. */
export const scopeOf = (n) => (n.file ? `w:${n.file}` : n.folder ? `f:${n.project}:${n.folder}` : n.project);

/**
 * Baca alamat scope dari browser (lihat di atas). Kosong = project Default.
 * Hasil: { project, folder, file, name } — folder/file = lokasi file sekarang (untuk file).
 */
export async function parseScope(scope) {
  const s = scope === undefined || scope === null ? '' : String(scope);
  if (s.startsWith('w:')) {
    const id = s.slice(2);
    const wf = isSafeId(id) ? await getWorkflow(id) : null;
    if (!wf) throw Object.assign(new Error('File (workflow) tidak ditemukan'), { status: 404 });
    return { project: await resolveProject(projectOf(wf)), folder: folderOf(wf), file: wf.id, name: wf.name };
  }
  if (s.startsWith('f:')) {
    const rest = s.slice(2);
    const i = rest.indexOf(':');
    if (i < 0) throw Object.assign(new Error('Alamat folder tidak valid'), { status: 400 });
    return { project: await resolveProject(rest.slice(0, i)), folder: normFolder(rest.slice(i + 1)), file: null, name: '' };
  }
  return { project: await resolveProject(s), folder: '', file: null, name: '' };
}

/** Nilai yang diatur sendiri oleh node (undefined = ikut induk). Project selalu punya nilai. */
function ownSync(p, kind, n) {
  const key = kindOf(kind).key;
  if (n.file) return p.fileSettings?.[n.file]?.[key];
  if (n.folder) return p.folderSettings?.[n.folder]?.[key];
  return p[key] === undefined ? kindOf(kind).empty() : p[key];
}

/** Rantai pewarisan: file → folder terdalam → … → project. */
function chainOf(n) {
  const out = [];
  if (n.file) out.push({ project: n.project, folder: n.folder, file: n.file });
  const segs = n.folder ? n.folder.split('/') : [];
  for (let i = segs.length; i > 0; i--) out.push({ project: n.project, folder: segs.slice(0, i).join('/'), file: null });
  out.push({ project: n.project, folder: '', file: null });
  return out;
}

/** Pengaturan yang berlaku di node n beserta node pemiliknya (sinkron, dari isi projects.json). */
function effectiveSync(p, kind, n) {
  for (const node of chainOf(n)) {
    const v = ownSync(p, kind, node);
    if (v !== undefined) return { value: kindOf(kind).fill(v), owner: node };
  }
  return { value: kindOf(kind).empty(), owner: { project: n.project, folder: '', file: null } };
}

/** Nama tingkat untuk ditampilkan: project “x”, folder “a/b”, file “y”. */
async function ownerLabel(p, node, fileName) {
  if (node.file) return `file “${fileName ?? (await getWorkflow(node.file))?.name ?? node.file}”`;
  if (node.folder) return `folder “${node.folder}”`;
  return p.id === LOOSE_PROJECT ? 'area di luar project' : `project “${p.name}”`;
}

/**
 * Pengaturan yang berlaku di sebuah scope, beserta asalnya:
 * { value, node, owner: { scope, level, label }, own: apakah scope ini mengatur sendiri }.
 */
export async function effectiveSetting(kind, scope) {
  const n = typeof scope === 'object' && scope ? scope : await parseScope(scope);
  const p = await getProject(n.project);
  if (!p) throw notFound();
  const { value, owner } = effectiveSync(p, kind, n);
  const own = nodeKey(owner) === nodeKey(n);
  return {
    value,
    node: n,
    own,
    owner: {
      scope: scopeOf(owner),
      key: nodeKey(owner),
      level: owner.file ? 'file' : owner.folder ? 'folder' : 'project',
      folder: owner.folder,
      file: owner.file,
      label: await ownerLabel(p, owner, owner.file === n.file ? n.name : undefined),
    },
  };
}

/** Pengaturan yang berlaku untuk setiap workflow sebuah project (untuk mengelompokkan per repo). */
export async function effectiveForWorkflows(kind, projectId, wfs) {
  const p = await getProject(projectId);
  if (!p) throw notFound();
  return new Map(wfs.map((w) => [w.id, effectiveSync(p, kind, { project: projectId, folder: w.folder || '', file: w.id })]));
}

/** Node pemilik pengaturan untuk file baru di sebuah folder (tanpa pengaturan file). */
export async function ownerForFolder(kind, projectId, folder) {
  const p = await getProject(projectId);
  if (!p) throw notFound();
  return effectiveSync(p, kind, { project: projectId, folder, file: null }).owner;
}

/**
 * Simpan pengaturan milik node sendiri. value undefined = kembali ikut induk (tidak berlaku untuk project).
 */
export async function setOwnSetting(kind, n, value) {
  const { key } = kindOf(kind);
  return update((d) => {
    const p = d.projects.find((x) => x.id === n.project);
    if (!p) throw notFound();
    if (!n.file && !n.folder) {
      if (value === undefined) throw Object.assign(new Error('Pengaturan project tidak bisa “ikut induk”; kosongkan saja isinya'), { status: 400 });
      p[key] = value;
      return value;
    }
    const bag = n.file ? (p.fileSettings ||= {}) : (p.folderSettings ||= {});
    const id = n.file || n.folder;
    const cur = { ...(bag[id] || {}) };
    if (value === undefined) delete cur[key];
    else cur[key] = value;
    if (Object.keys(cur).length) bag[id] = cur;
    else delete bag[id];
    return value;
  });
}

/** Semua tingkat yang punya kredensial untuk jenis ini (untuk “pakai token/API key yang sudah ada”), tanpa rahasianya. */
async function credentialSources(kind, exceptScope, hasSecret, urlOf, extra = () => ({})) {
  const d = await load();
  const names = new Map((await listWorkflows()).map((w) => [w.id, w.name]));
  const out = [];
  for (const p of d.projects) {
    const nodes = [{ project: p.id, folder: '', file: null }];
    for (const f of Object.keys(p.folderSettings || {})) nodes.push({ project: p.id, folder: f, file: null });
    for (const w of Object.keys(p.fileSettings || {})) if (names.has(w)) nodes.push({ project: p.id, folder: '', file: w });
    for (const n of nodes) {
      const v = ownSync(p, kind, n);
      if (!v || !hasSecret(v) || scopeOf(n) === exceptScope) continue;
      const where = n.file ? ` › ${names.get(n.file)}` : n.folder ? ` › ${n.folder}` : '';
      out.push({ id: scopeOf(n), name: `${p.name}${where}`, url: String(urlOf(v)).replace(/\/+$/, '').toLowerCase(), ...extra(v) });
    }
  }
  return out;
}

/** Nilai milik sebuah tingkat sumber kredensial (alamat scope dari credentialSources). */
export async function ownSettingAt(kind, scope) {
  const n = await parseScope(scope);
  const p = await getProject(n.project);
  if (!p) throw notFound();
  return kindOf(kind).fill(ownSync(p, kind, n));
}

/** Tingkat lain yang sudah punya token repo, untuk dipinjam di server yang sama (tanpa token-nya). */
export const tokenSources = (exceptScope) =>
  credentialSources('repo', exceptScope, (r) => r.token && r.url, (r) => r.url, (r) => ({ provider: r.provider === 'github' ? 'github' : 'gitlab' }));

/** Tingkat lain yang sudah punya API key TestRail (tanpa key-nya). */
export const testRailKeySources = (exceptScope) => credentialSources('testrail', exceptScope, (t) => t.apiKey && t.url, (t) => t.url);

/** Ringkasan pengaturan sendiri di folder & file, untuk penanda di Explorer: { "<folder>": ["repo", …] }. */
function customOf(bag) {
  const out = {};
  for (const [id, v] of Object.entries(bag || {})) {
    const kinds = Object.entries(KINDS).filter(([, def]) => v?.[def.key] !== undefined).map(([k]) => k);
    if (kinds.length) out[id] = kinds;
  }
  return out;
}

/** Pengaturan folder ikut pindah / hilang bersama foldernya. */
function moveFolderSettings(p, from, to) {
  if (!p.folderSettings) return;
  const next = {};
  for (const [f, v] of Object.entries(p.folderSettings)) {
    if (!inFolder(f, from)) next[f] = v;
    else if (to) next[to + f.slice(from.length)] = v;
  }
  p.folderSettings = next;
}

/** Pengaturan file yang dihapus ikut dihapus. */
export async function forgetFileSettings(projectId, fileId) {
  return update((d) => {
    const p = d.projects.find((x) => x.id === projectId);
    if (p?.fileSettings?.[fileId]) delete p.fileSettings[fileId];
    return true;
  });
}

export { KIND_LABEL };

// ---------- folder (subproject) ----------
// Folder yang berisi workflow terlihat dari workflow-nya; folder kosong dicatat di project.folders.
// Repo, TestRail, dan folder report ikut project kecuali folder / file mengatur sendiri (lihat di atas).

/** Folder `path` sudah ada di project (dicatat, atau berisi workflow / subfolder)? */
function folderExists(p, path, wfs) {
  return (p.folders || []).some((f) => inFolder(f, path)) || wfs.some((w) => w.project === p.id && inFolder(w.folder, path));
}

/** Lokasi folder project disk di komputer (null = project biasa). */
async function diskDir(projectId, folder) {
  const p = await getProject(projectId);
  if (!p?.diskPath) return null;
  return path.join(p.diskPath, ...(folder ? folder.split('/') : []));
}

const exists = (f) => fs.access(f).then(() => true, () => false);

export async function createFolder(id, path) {
  const f = normFolder(path);
  if (!f) throw Object.assign(new Error('Nama folder wajib diisi'), { status: 400 });
  const onDisk = await diskDir(id, f);
  if (onDisk) {
    if (await exists(onDisk)) throw Object.assign(new Error(`Folder “${f}” sudah ada`), { status: 409 });
    await fs.mkdir(onDisk, { recursive: true });
    return f;
  }
  const wfs = await listWorkflows();
  return update((d) => {
    const p = d.projects.find((x) => x.id === id);
    if (!p) throw notFound();
    if (folderExists(p, f, wfs)) throw Object.assign(new Error(`Folder “${f}” sudah ada`), { status: 409 });
    p.folders = [...(p.folders || []), f];
    return f;
  });
}

/** Ganti nama atau pindahkan folder (beserta isinya) di dalam project yang sama. */
export async function renameFolder(id, from, to) {
  const a = normFolder(from);
  const b = normFolder(to);
  if (!a || !b) throw Object.assign(new Error('Nama folder wajib diisi'), { status: 400 });
  if (a === b) return b;
  if (inFolder(b, a)) throw Object.assign(new Error('Folder tidak bisa dipindah ke dalam dirinya sendiri'), { status: 400 });
  const fromDisk = await diskDir(id, a);
  if (fromDisk) {
    const toDisk = await diskDir(id, b);
    if (!(await exists(fromDisk))) throw Object.assign(new Error(`Folder “${a}” tidak ditemukan`), { status: 404 });
    if (await exists(toDisk)) throw Object.assign(new Error(`Folder “${b}” sudah ada`), { status: 409 });
    await fs.mkdir(path.dirname(toDisk), { recursive: true });
    await fs.rename(fromDisk, toDisk);
    await diskFolderMoved(id, a, b);
    await update((d) => {
      const p = d.projects.find((x) => x.id === id);
      if (p) moveFolderSettings(p, a, b);
    });
    return b;
  }
  const wfs = await listWorkflows();
  await update((d) => {
    const p = d.projects.find((x) => x.id === id);
    if (!p) throw notFound();
    if (!folderExists(p, a, wfs)) throw Object.assign(new Error(`Folder “${a}” tidak ditemukan`), { status: 404 });
    if (folderExists(p, b, wfs)) throw Object.assign(new Error(`Folder “${b}” sudah ada`), { status: 409 });
    const kept = (p.folders || []).filter((f) => !inFolder(f, a));
    const moved = (p.folders || []).filter((f) => inFolder(f, a)).map((f) => b + f.slice(a.length));
    p.folders = [...kept, ...new Set([b, ...moved])];
    moveFolderSettings(p, a, b);
    return b;
  });
  await moveFolderWorkflows(id, a, b);
  return b;
}

/** Hapus folder yang sudah kosong (tidak berisi workflow). */
export async function deleteFolder(id, path) {
  const f = normFolder(path);
  if (!f) throw Object.assign(new Error('Folder tidak dikenal'), { status: 400 });
  const used = (await listWorkflows()).filter((w) => w.project === id && inFolder(w.folder, f)).length;
  if (used) throw Object.assign(new Error(`Folder “${f}” masih berisi ${used} file. Hapus atau pindahkan dulu isinya.`), { status: 409 });
  const onDisk = await diskDir(id, f);
  if (onDisk) {
    // hanya folder yang benar-benar kosong (boleh berisi subfolder kosong) yang dihapus dari disk
    if (await hasAnyFile(onDisk)) throw Object.assign(new Error(`Folder “${f}” masih berisi file lain di disk. Hapus atau pindahkan isinya lewat Finder / File Explorer.`), { status: 409 });
    await fs.rm(onDisk, { recursive: true, force: true });
    return update((d) => {
      const p = d.projects.find((x) => x.id === id);
      if (p) moveFolderSettings(p, f, null);
      return true;
    });
  }
  return update((d) => {
    const p = d.projects.find((x) => x.id === id);
    if (!p) throw notFound();
    p.folders = (p.folders || []).filter((x) => !inFolder(x, f));
    moveFolderSettings(p, f, null);
    return true;
  });
}

/** Ada file (apa pun) di dalam folder ini atau subfoldernya? */
async function hasAnyFile(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const e of entries) {
    if (!e.isDirectory()) return true;
    if (await hasAnyFile(path.join(dir, e.name))) return true;
  }
  return false;
}
