// Penyimpanan workflow berbasis file JSON.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { SECRET_FIELDS } from '@/shared/constants';
import { CURRENT_SYNTAX, upgradeWorkflow } from '@/shared/migrate';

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
  readyPromise ??= Promise.all(Object.values(dirs).map((d) => fs.mkdir(d, { recursive: true })));
  return readyPromise;
}

export const isSafeId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
export const newId = () => crypto.randomBytes(8).toString('hex');

// ---------- workflow ----------
const wfPath = (id) => path.join(dirs.workflows, `${id}.json`);

export async function listWorkflows() {
  await ready();
  const files = (await fs.readdir(dirs.workflows)).filter((f) => f.endsWith('.json'));
  const items = await Promise.all(
    files.map(async (f) => {
      const wf = JSON.parse(await fs.readFile(path.join(dirs.workflows, f), 'utf8'));
      return { id: wf.id, name: wf.name, updatedAt: wf.updatedAt };
    })
  );
  return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getWorkflow(id) {
  if (!isSafeId(id)) return null;
  try {
    // workflow lama ({acak:13} di Pola) langsung diubah ke sintaks {{ }}
    return upgradeWorkflow(JSON.parse(await fs.readFile(wfPath(id), 'utf8')));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/** Versi untuk dikirim ke browser: setiap field rahasia (password, token, …) diganti MASK. */
export function toPublic(wf) {
  return {
    ...wf,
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
  await fs.writeFile(wfPath(id), JSON.stringify(wf, null, 2));
  return wf;
}

/** Tulis workflow apa adanya (dipakai sinkronisasi repo; rahasia sudah berupa nilai asli, bukan MASK). */
export async function writeWorkflowRaw(wf) {
  await ready();
  if (!isSafeId(wf.id)) throw new Error('id workflow tidak valid');
  await fs.writeFile(wfPath(wf.id), JSON.stringify(wf, null, 2));
  return wf;
}

export async function deleteWorkflow(id) {
  if (!isSafeId(id)) return false;
  await fs.rm(wfPath(id), { force: true });
  return true;
}
