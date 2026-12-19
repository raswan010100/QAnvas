// Sinkronisasi workflow lokal dengan repo bersama di GitLab atau GitHub (sumber kebenaran).
// Branch utama (main) = skenario resmi yang sudah disetujui. Perubahan diajukan lewat Merge Request
// (GitLab) / Pull Request (GitHub), disetujui / digabung di sana oleh reviewer (maker–checker).
//
// Setiap workflow yang terhubung menyimpan wf.repo:
//   path    file di repo, misal "workflows/transfer-skn.qanvas.json"
//   blob    blob id Git versi resmi saat terakhir sinkron (dasar perubahan lokal)
//   version info versi resmi itu: nomor, commit, tanggal, penyetuju (untuk toolbar & laporan)
//   mr      Merge Request yang sedang diajukan: { iid, url, branch, state, blob }
// Status dihitung dengan membandingkan blob id: isi lokal (dihitung dengan cara Git), versi dasar, dan versi di main.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, getWorkflow, listWorkflows, newId, writeWorkflowRaw } from '../store.js';
import { gitlab } from './gitlab.js';
import { github } from './github.js';
import { repoTerms } from '@/shared/repo-terms';
import { SECRET_FIELDS } from '@/shared/constants';
import { describeChanges, repoDocument, repoFileName, repoText, REPO_EXT } from '@/shared/repo-content';

const SETTINGS = path.join(DATA_DIR, 'repo.json');
const MASK = '********';

// ---------- pengaturan ----------

const DEFAULTS = { provider: 'gitlab', url: '', project: '', branch: 'main', folder: 'workflows', token: '' };

export async function readSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(await fs.readFile(SETTINGS, 'utf8')) };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Untuk browser: token tidak pernah dikirim. */
export const publicSettings = (s) => ({ ...s, token: s.token ? MASK : '', configured: isConfigured(s) });
export const isConfigured = (s) => !!(s.url && s.project && s.token);

export async function saveSettings(input) {
  const prev = await readSettings();
  const clean = (v) => String(v ?? '').trim();
  const provider = input.provider === 'github' ? 'github' : 'gitlab';
  const next = {
    provider,
    url: clean(input.url).replace(/\/+$/, '') || (provider === 'github' ? 'https://github.com' : ''),
    project: clean(input.project).replace(/^\/+|\/+$/g, ''),
    branch: clean(input.branch) || 'main',
    folder: clean(input.folder).replace(/^\/+|\/+$/g, '') || 'workflows',
    // MASK = token lama dipertahankan
    token: input.token === MASK ? prev.token : clean(input.token),
  };
  const t = terms(next);
  if (next.url && !/^https?:\/\//i.test(next.url)) throw new Error(`Alamat ${t.name} harus diawali https:// (atau http://)`);
  if (provider === 'github' && next.project && !/^[^/\s]+\/[^/\s]+$/.test(next.project)) throw new Error('Repo GitHub ditulis owner/nama-repo, misal bank-qa/qanvas-skenario');
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SETTINGS, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

/** Istilah per penyedia: nama, sebutan pengajuan, dan penanda nomornya. */
export const terms = (s) => repoTerms(s?.provider);

/** Klien GitLab atau GitHub sesuai pengaturan (antarmukanya sama). */
export function repoClient(s, fetchImpl) {
  return s.provider === 'github' ? github(s, fetchImpl) : gitlab(s, fetchImpl);
}

/** Repo yang sedang diatur; keterkaitan workflow ke repo lain (setelah ganti pengaturan) diabaikan. */
export const originOf = (s) => `${s.provider}:${String(s.url).toLowerCase()}/${String(s.project).toLowerCase()}`;
function scoped(wf, s) {
  if (wf?.repo?.origin && wf.repo.origin !== originOf(s)) wf.repo = undefined;
  return wf;
}

const INIT_README = `# Skenario QAnvas

Repo ini berisi skenario QAnvas yang sudah disetujui tim, satu file per workflow di folder \`workflows/\`.

- Jangan ubah file di sini langsung. Pakai tombol **Repository → Ajukan perubahan** di QAnvas.
- Perubahan masuk lewat Merge Request / Pull Request dan jadi resmi setelah disetujui dan digabung.
- Password, token, dan nilai variabel rahasia tidak pernah disimpan di repo ini.
`;

/**
 * Pastikan branch resmi ada. Repo yang masih kosong (baru dibuat, belum ada commit) disiapkan dengan README;
 * repo yang sudah berisi tapi tidak punya branch itu: galat yang jelas.
 */
async function ensureBranch(gl, s, t) {
  if (await gl.branch(s.branch)) return;
  if (await gl.isEmpty()) {
    await gl.initRepo(s.branch, INIT_README);
    return;
  }
  throw Object.assign(new Error(`Branch “${s.branch}” tidak ada di ${t.name} (${s.project}). Periksa nama branch resmi di Pengaturan.`), { status: 400 });
}

async function client() {
  const s = await readSettings();
  if (!isConfigured(s)) throw Object.assign(new Error('Repository belum diatur. Isi penyedia, alamat, repo/project, dan token di panel Repository.'), { status: 400 });
  return { s, gl: repoClient(s), t: terms(s) };
}

// ---------- isi & identitas ----------

/** Blob id Git untuk teks (sama dengan yang dihitung GitLab / GitHub), jadi isi identik = blob id sama. */
export const blobOf = (text) => crypto.createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest('hex');

const localBlob = (wf) => blobOf(repoText(wf));

function parseRepoFile(text, file) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new Error(`${file} bukan file skenario QAnvas yang valid (JSON rusak)`);
  }
  if (doc?.app !== 'QAnvas' || !Array.isArray(doc.nodes)) throw new Error(`${file} bukan file skenario QAnvas`);
  return doc;
}

// ---------- versi resmi ----------

/**
 * Info versi resmi sebuah file di main: nomor (jumlah perubahan), commit, tanggal, siapa yang mengubah,
 * menyetujui, dan menggabungkan.
 */
async function versionInfo(gl, s, file, blob) {
  const history = await gl.history(s.branch, file);
  const last = history[0];
  if (!last) return null;
  const info = {
    blob,
    number: history.length,
    commit: last.id,
    shortCommit: last.short_id || String(last.id).slice(0, 8),
    date: last.committed_date || last.created_at,
    author: last.author_name,
    approvedBy: [],
    mergedBy: null,
    mergeRequest: null,
  };
  const mrs = (await gl.mergeRequestsOfCommit(last.id)) || [];
  const mr = mrs.find((m) => m.state === 'merged') || mrs[0];
  if (mr) {
    info.mergeRequest = { iid: mr.iid, url: mr.web_url, title: mr.title, author: mr.author?.name };
    info.mergedBy = mr.merged_by?.name || null;
    info.date = mr.merged_at || info.date;
    info.approvedBy = await gl.approvers(mr.iid);
  }
  return info;
}

/** Ringkas satu baris untuk toolbar & laporan, misal "v12 · disetujui Andi · 18/12/2026 · commit 3f9a2c1". */
export function versionLabel(v) {
  if (!v) return '';
  const date = v.date ? new Date(v.date).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const who = v.approvedBy?.length ? `disetujui ${v.approvedBy.join(', ')}` : v.mergedBy ? `digabung ${v.mergedBy}` : v.author ? `oleh ${v.author}` : '';
  return [`v${v.number}`, who, date, v.shortCommit && `commit ${v.shortCommit}`].filter(Boolean).join(' · ');
}

// ---------- status ----------

/**
 * Status semua workflow lokal dan skenario yang hanya ada di repo.
 * state: official | behind | changed | diverged | review | new | conflict-name | remote-only
 */
export async function repoStatus() {
  const { s, gl } = await client();
  const tree = (await gl.tree(s.branch, s.folder)).filter((f) => f.path.endsWith(REPO_EXT));
  const remote = new Map(tree.map((f) => [f.path, f.id]));
  const list = await listWorkflows();
  const items = [];
  const linked = new Set();

  for (const summary of list) {
    const wf = scoped(await getWorkflow(summary.id), s);
    if (!wf) continue;
    const mine = localBlob(wf);
    const link = wf.repo?.path ? wf.repo : null;
    let changedLink = false;

    // Merge Request yang sedang diajukan: perbarui statusnya
    if (link?.mr && link.mr.state === 'opened') {
      const mr = await gl.mergeRequest(link.mr.iid).catch(() => null);
      if (mr && mr.state !== link.mr.state) {
        link.mr = { ...link.mr, state: mr.state, mergedBy: mr.merged_by?.name || null };
        changedLink = true;
      }
    }

    const path = link?.path || `${s.folder}/${repoFileName(wf.name)}`;
    const remoteBlob = remote.get(path) || null;
    if (remoteBlob) linked.add(path);

    // pengajuan saya sudah digabung: isi yang saya ajukan kini versi resmi, jadi itu dasar perubahan berikutnya
    // (meski saya sudah mengubah lagi sebelum sempat memeriksa)
    if (link?.mr?.state === 'merged' && remoteBlob && remoteBlob === link.mr.blob && link.blob !== remoteBlob) {
      link.blob = remoteBlob;
      link.version = await versionInfo(gl, s, path, remoteBlob).catch(() => link.version || null);
      link.mr = null;
      changedLink = true;
    }

    let state;
    if (!link) state = remoteBlob ? (remoteBlob === mine ? 'official' : 'conflict-name') : 'new';
    else if (remoteBlob && remoteBlob === mine) state = 'official';
    else if (link.mr?.state === 'opened') state = 'review';
    else if (!remoteBlob) state = 'new';
    else {
      const localChanged = mine !== link.blob;
      const remoteChanged = remoteBlob !== link.blob;
      state = localChanged && remoteChanged ? 'diverged' : remoteChanged ? 'behind' : 'changed';
    }

    // isi lokal sama dengan versi resmi: catat keterkaitannya (misal setelah MR digabung, atau file sama)
    if (state === 'official' && (!link || link.blob !== remoteBlob || link.version?.blob !== remoteBlob || link.mr)) {
      wf.repo = { origin: originOf(s), path, blob: remoteBlob, version: await versionInfo(gl, s, path, remoteBlob).catch(() => link?.version || null), mr: null };
      changedLink = true;
    }
    if (changedLink) await writeWorkflowRaw(wf);

    items.push({
      id: wf.id,
      name: wf.name,
      path,
      state,
      version: wf.repo?.version || null,
      versionLabel: versionLabel(wf.repo?.version),
      mr: wf.repo?.mr || null,
      mrHasNewChanges: state === 'review' && wf.repo?.mr?.blob !== mine,
      mrClosed: wf.repo?.mr?.state === 'closed',
    });
  }

  for (const f of tree) {
    if (linked.has(f.path) || items.some((i) => i.path === f.path)) continue;
    items.push({ id: null, name: f.name.replace(REPO_EXT, ''), path: f.path, state: 'remote-only', version: null, versionLabel: '', mr: null });
  }
  const project = await gl.project().catch(() => null);
  return { settings: publicSettings(s), project: project ? { name: project.path_with_namespace, url: project.web_url } : null, items };
}

// ---------- perbedaan ----------

/** Perubahan antara versi resmi (main) dan versi lokal, dalam bahasa biasa. */
export async function repoDiff(id) {
  const { s, gl } = await client();
  const wf = scoped(await getWorkflow(id), s);
  if (!wf) throw Object.assign(new Error('Workflow tidak ditemukan'), { status: 404 });
  const file = wf.repo?.path || `${s.folder}/${repoFileName(wf.name)}`;
  const remote = await gl.file(s.branch, file);
  const official = remote ? parseRepoFile(remote.content, file) : null;
  const local = repoDocument(wf);
  return {
    path: file,
    official: !!official,
    /** isi kedua versi, untuk tampilan perbedaan kartu per kartu */
    before: official,
    after: local,
    officialLabel: wf.repo?.version ? versionLabel(wf.repo.version) : '',
    // yang akan berubah di versi resmi kalau perubahan lokal diajukan
    mine: describeChanges(official, local),
    // yang akan berubah di laptop ini kalau versi resmi diambil
    theirs: official ? describeChanges(local, official) : [],
  };
}

// ---------- ambil versi resmi ----------

/**
 * Ambil versi resmi ke laptop ini. Rahasia lokal (password per kartu, nilai variabel rahasia) dipertahankan.
 * Kalau ada perubahan lokal yang belum diajukan: tanpa force → ditolak; keepCopy → perubahan disimpan dulu
 * sebagai workflow terpisah "… (draft saya)".
 */
export async function repoPull({ id, path: file, force = false, keepCopy = false }) {
  const { s, gl } = await client();
  const local = id ? scoped(await getWorkflow(id), s) : null;
  if (id && !local) throw Object.assign(new Error('Workflow tidak ditemukan'), { status: 404 });
  const target = local?.repo?.path || file || (local ? `${s.folder}/${repoFileName(local.name)}` : null);
  if (!target || !target.endsWith(REPO_EXT) || target.includes('..')) throw Object.assign(new Error('File skenario tidak valid'), { status: 400 });
  const remote = await gl.file(s.branch, target);
  if (!remote) throw Object.assign(new Error(`${target} belum ada di versi resmi (${s.branch})`), { status: 404 });
  const doc = parseRepoFile(remote.content, target);

  let copy = null;
  if (local) {
    const mine = localBlob(local);
    const dirty = mine !== remote.blob && (!local.repo?.blob || mine !== local.repo.blob);
    if (dirty && !force && !keepCopy) {
      return { needConfirm: true, changes: describeChanges(repoDocument(local), doc) };
    }
    if (dirty && keepCopy) {
      copy = { ...structuredClone(local), id: newId(), name: `${local.name} (draft saya)`, repo: undefined, createdAt: new Date().toISOString() };
      await writeWorkflowRaw(copy);
    }
  }

  // rahasia lokal dipertahankan: per kartu (id kartu sama) dan per nama variabel
  const oldNodes = new Map((local?.nodes || []).map((n) => [n.id, n]));
  const nodes = doc.nodes.map((n) => {
    const data = { ...n.data };
    const prev = oldNodes.get(n.id);
    for (const k of SECRET_FIELDS) if (prev?.data?.[k] && k in data) data[k] = prev.data[k];
    return { id: String(n.id), type: n.type, position: n.position || { x: 0, y: 0 }, data };
  });
  const oldVars = new Map((local?.vars || []).map((v) => [v.name, v]));
  const vars = (doc.vars || []).map((v) => {
    const prev = oldVars.get(v.name);
    return v.secret && prev?.secret ? { ...v, value: prev.value, values: prev.values || {} } : { ...v, values: v.values || {} };
  });
  const profiles = doc.profiles || [];
  const now = new Date().toISOString();
  const wf = {
    id: local?.id || newId(),
    name: doc.name,
    nodes,
    edges: doc.edges || [],
    vars,
    profiles,
    profile: profiles.includes(local?.profile) ? local.profile : '',
    syntax: doc.syntax || 2,
    createdAt: local?.createdAt || now,
    updatedAt: now,
    repo: { origin: originOf(s), path: target, blob: remote.blob, version: await versionInfo(gl, s, target, remote.blob).catch(() => null), mr: null },
  };
  await writeWorkflowRaw(wf);
  return { workflow: wf.id, copy: copy?.id || null, versionLabel: versionLabel(wf.repo.version) };
}

// ---------- ajukan perubahan ----------

const stamp = () => `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${crypto.randomBytes(2).toString('hex')}`;

/**
 * Ajukan perubahan workflow ini: commit ke branch baru dari main, lalu buka Merge Request ke main.
 * Kalau Merge Request-nya masih terbuka, perubahan tambahan dikirim ke branch yang sama.
 */
export async function repoSubmit({ id, title, note }) {
  const { s, gl, t } = await client();
  const wf = scoped(await getWorkflow(id), s);
  if (!wf) throw Object.assign(new Error('Workflow tidak ditemukan'), { status: 404 });
  const me = await gl.me();
  const file = wf.repo?.path || `${s.folder}/${repoFileName(wf.name)}`;
  const text = repoText(wf);
  const mine = blobOf(text);
  const remote = await gl.file(s.branch, file);
  const official = remote ? parseRepoFile(remote.content, file) : null;

  if (remote && remote.blob === mine) {
    return { nothing: true, message: 'Tidak ada yang perlu diajukan: isinya sudah sama dengan versi resmi.' };
  }
  if (remote && !wf.repo?.path) {
    throw Object.assign(new Error(`Sudah ada skenario resmi dengan nama file ${file}. Ambil versi resmi itu dulu, atau ganti nama workflow ini kalau memang skenario yang berbeda.`), { status: 409 });
  }
  if (remote && wf.repo?.blob && remote.blob !== wf.repo.blob) {
    throw Object.assign(new Error('Ada versi resmi yang lebih baru sejak Anda terakhir mengambil. Ambil versi resmi dulu (perubahan Anda bisa disimpan sebagai salinan), lalu terapkan lagi perubahan Anda.'), { status: 409 });
  }

  const changes = describeChanges(official, repoDocument(wf));
  const description = [
    `Diajukan dari QAnvas oleh **${me.name || me.username}**.`,
    note ? `\n${String(note).trim()}\n` : '',
    '### Perubahan',
    ...changes.map((c) => `- ${c}`),
    '',
    `File: \`${file}\``,
    '',
    '_Password, token, dan nilai variabel rahasia tidak disimpan di repo._',
  ].join('\n');

  let mr = wf.repo?.mr?.state === 'opened' ? wf.repo.mr : null;
  const updated = !!mr;
  if (mr) {
    // Merge Request masih terbuka: tambah commit ke branch yang sama
    await gl.commit({ branch: mr.branch, message: title || `Perbarui skenario: ${wf.name}`, path: file, content: text, create: false });
    await gl.updateMergeRequest(mr.iid, { description }).catch(() => null);
    mr = { ...mr, blob: mine };
  } else {
    const branch = `qanvas/${me.username}/${repoFileName(wf.name).replace(REPO_EXT, '')}-${stamp()}`;
    await ensureBranch(gl, s, t);
    await gl.commit({ branch, startBranch: s.branch, message: title || `${official ? 'Ubah' : 'Tambah'} skenario: ${wf.name}`, path: file, content: text, create: !remote });
    const opened = await gl.openMergeRequest({ source: branch, target: s.branch, title: title || `${official ? 'Ubah' : 'Tambah'} skenario: ${wf.name}`, description });
    mr = { iid: opened.iid, url: opened.web_url, branch, state: 'opened', blob: mine, ref: t.ref(opened.iid), term: t.mr };
  }
  wf.repo = { origin: originOf(s), path: file, blob: wf.repo?.blob || null, version: wf.repo?.version || null, mr };
  await writeWorkflowRaw(wf);
  return { mr, changes, updated };
}

// ---------- untuk run & laporan ----------

/**
 * Versi skenario yang dipakai sebuah run, dari keterkaitan terakhir (tanpa menghubungi GitLab):
 * { state: official|draft|unlinked, label }.
 */
export function runVersion(wf) {
  const link = wf.repo;
  if (!link?.path) return { state: 'unlinked', label: 'Belum di repo (bukan skenario resmi)' };
  const mine = localBlob(wf);
  if (link.blob && mine === link.blob && link.version) {
    return { state: 'official', label: `Resmi ${versionLabel(link.version)}`, path: link.path, version: link.version };
  }
  const base = link.version ? ` dari resmi ${versionLabel(link.version)}` : '';
  const mr = link.mr?.state === 'opened' ? ` · diajukan di ${link.mr.term || 'Merge Request'} ${link.mr.ref || `!${link.mr.iid}`}` : '';
  return { state: 'draft', label: `Draft (ada perubahan${base})${mr}`, path: link.path, version: link.version || null };
}

// ---------- pengajuan (Merge Request) dari siapa pun ----------

const isScenario = (s, path) => !!path && path.startsWith(`${s.folder}/`) && path.endsWith(REPO_EXT);

/** Merge Request terbuka ke branch resmi yang mengubah skenario. */
export async function repoProposals() {
  const { s, gl } = await client();
  const mrs = await gl.openMergeRequests(s.branch);
  const out = [];
  for (const mr of mrs) {
    const files = (await gl.mergeRequestFiles(mr.iid))
      .filter((f) => isScenario(s, f.new_path) || isScenario(s, f.old_path))
      .map((f) => ({
        path: f.deleted_file ? f.old_path : f.new_path,
        oldPath: f.old_path,
        status: f.new_file ? 'added' : f.deleted_file ? 'removed' : f.renamed_file ? 'renamed' : 'changed',
      }));
    if (!files.length) continue;
    out.push({
      iid: mr.iid,
      title: mr.title,
      author: mr.author?.name || mr.author?.username || '',
      url: mr.web_url,
      branch: mr.source_branch,
      updatedAt: mr.updated_at || mr.created_at || null,
      draft: !!(mr.draft || mr.work_in_progress),
      files,
    });
  }
  return { branch: s.branch, items: out };
}

/** Isi satu skenario di Merge Request (branch yang diajukan) dan di branch resmi. */
export async function repoProposalFile({ iid, path }) {
  const { s, gl, t } = await client();
  const mr = await gl.mergeRequest(Number(iid));
  if (!mr) throw Object.assign(new Error(`${t.mr} ${t.ref(iid)} tidak ditemukan`), { status: 404 });
  const files = await gl.mergeRequestFiles(mr.iid);
  const f = files.find((x) => x.new_path === path || x.old_path === path);
  if (!f) throw Object.assign(new Error(`${path} tidak diubah di ${t.mr} ${t.ref(iid)}`), { status: 404 });
  const [proposed, official] = await Promise.all([
    f.deleted_file ? null : gl.file(mr.source_branch, f.new_path),
    f.new_file ? null : gl.file(mr.target_branch, f.old_path),
  ]);
  const after = proposed ? parseRepoFile(proposed.content, f.new_path) : null;
  const before = official ? parseRepoFile(official.content, f.old_path) : null;
  let officialLabel = '';
  if (official) officialLabel = versionLabel(await versionInfo(gl, s, f.old_path, official.blob));
  return {
    iid: mr.iid,
    title: mr.title,
    author: mr.author?.name || mr.author?.username || '',
    url: mr.web_url,
    state: mr.state,
    path,
    before,
    after,
    officialLabel,
  };
}
