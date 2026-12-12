// Penyimpanan workflow berbasis file JSON.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { SECRET_FIELDS } from '@/shared/constants';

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
    return JSON.parse(await fs.readFile(wfPath(id), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/** Versi untuk dikirim ke browser: setiap field rahasia (password, token, …) diganti MASK. */
export function toPublic(wf) {
  return {
    ...wf,
    nodes: wf.nodes.map((n) => {
      if (!n.data) return n;
      const data = { ...n.data };
      for (const k of SECRET_FIELDS) if (k in data) data[k] = data[k] ? MASK : '';
      return { ...n, data };
    }),
  };
}

/** Simpan workflow. Rahasia diisi langsung di kartu; MASK berarti pertahankan nilai lama. */
export async function saveWorkflow(id, input) {
  await ready();
  const prev = await getWorkflow(id);
  const prevNodes = new Map((prev?.nodes || []).map((n) => [n.id, n]));
  const nodes = (input.nodes || []).map((n) => {
    const data = { ...(n.data || {}) };
    for (const k of SECRET_FIELDS) {
      if (data[k] === MASK) data[k] = prevNodes.get(n.id)?.data?.[k] || '';
    }
    return { id: String(n.id), type: n.type, position: n.position || { x: 0, y: 0 }, data };
  });
  const wf = {
    id,
    name: String(input.name || 'Workflow tanpa nama').slice(0, 120),
    nodes,
    edges: (input.edges || []).map((e) => ({ from: String(e.from), to: String(e.to) })),
    createdAt: prev?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(wfPath(id), JSON.stringify(wf, null, 2));
  return wf;
}

export async function deleteWorkflow(id) {
  if (!isSafeId(id)) return false;
  await fs.rm(wfPath(id), { force: true });
  return true;
}
