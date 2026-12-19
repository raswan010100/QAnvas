// Kembalikan satu perubahan di workflow lokal ke isi versi resmi (dari tampilan perbedaan).
// Dipakai di browser: hasilnya disimpan seperti suntingan biasa. Password dan nilai variabel rahasia lokal
// tidak ikut diganti (versi resmi memang tidak menyimpannya), begitu juga penanda tampilan seperti item terlipat.
import { SECRET_FIELDS } from "./constants";
import { alignItems, repoDocument, type RepoDocument, type RepoNode } from "./repo-content";
import type { Edge, Workflow, WorkflowNode } from "./types";

type Obj = Record<string, unknown>;

export type RevertOp =
  | { kind: "position"; nodeId: string }
  | { kind: "positions" }
  | { kind: "node"; nodeId: string }
  | { kind: "field"; nodeId: string; path: string }
  | { kind: "edge"; from: string; to: string }
  | { kind: "var"; name: string }
  | { kind: "name" }
  | { kind: "profiles" };

const clone = <T>(v: T): T => structuredClone(v);
const UI_KEYS = ["_collapsed", "_copyFrom"];

/** Isi kartu resmi, dengan rahasia dan penanda tampilan milik kartu lokal tetap dipakai. */
function officialData(official: RepoNode, local?: WorkflowNode): Obj {
  const data = clone(official.data);
  const mine = (local?.data ?? {}) as unknown as Obj;
  for (const k of [...SECRET_FIELDS, ...UI_KEYS]) if (k in mine) data[k] = mine[k];
  return data;
}

function revertField(wf: Workflow, node: WorkflowNode, off: RepoNode, path: string): Workflow {
  const data = clone(node.data) as unknown as Obj;
  const [key, idx, ...rest] = path.split(".");
  if (key === "type") return revertNode(wf, off.id, null);
  const offVal = off.data[key];
  const localVal = data[key];
  if (idx === undefined) {
    // nilai tunggal
    if (offVal === undefined) delete data[key];
    else data[key] = clone(offVal);
  } else if (!Array.isArray(offVal ?? localVal) || (Array.isArray(localVal) === false && Array.isArray(offVal) === false)) {
    // objek biasa (misal header): satu kunci
    const o = { ...((localVal as Obj) ?? {}) };
    const src = (offVal ?? {}) as Obj;
    if (idx in src) o[idx] = clone(src[idx]);
    else delete o[idx];
    data[key] = o;
  } else {
    // item daftar (langkah, kolom, query, …): pasangkan dulu seperti di tampilan perbedaan
    const offList = ((offVal as Obj[]) ?? []).slice();
    const list = ((localVal as Obj[]) ?? []).slice();
    const normalized = (repoDocument({ ...wf, nodes: [node as unknown as RepoNode] }).nodes[0].data[key] as Obj[]) ?? [];
    const pairs = alignItems(offList, normalized);
    const field = rest[0];
    if (idx.startsWith("lama")) {
      // item yang dihapus: sisipkan lagi setelah pasangan item resmi sebelumnya
      const i = Number(idx.slice(4));
      let at = 0;
      for (const [a, b] of pairs) if (a !== null && a < i && b !== null) at = b + 1;
      list.splice(at, 0, clone(offList[i]));
    } else {
      const j = Number(idx);
      const pair = pairs.find(([, b]) => b === j);
      const i = pair?.[0] ?? null;
      if (field === "~urutan") {
        // pindahkan item kembali ke urutan resminya
        const target = offList.findIndex((o) => JSON.stringify(o) === JSON.stringify(normalized[j]));
        const [item] = list.splice(j, 1);
        list.splice(Math.max(0, Math.min(list.length, target)), 0, item);
      } else if (i === null) {
        // item baru: hapus
        list.splice(j, 1);
      } else if (field === undefined) {
        list[j] = { ...clone(offList[i]), ...Object.fromEntries(UI_KEYS.filter((k) => k in list[j]).map((k) => [k, list[j][k]])) };
      } else {
        const item = { ...list[j] };
        const src = offList[i];
        const sub = rest[1];
        if (sub !== undefined && src[field] && typeof src[field] === "object") {
          const o = { ...((item[field] as Obj) ?? {}) };
          const s = src[field] as Obj;
          if (sub in s) o[sub] = clone(s[sub]);
          else delete o[sub];
          item[field] = o;
        } else if (field in src) item[field] = clone(src[field]);
        else delete item[field];
        list[j] = item;
      }
    }
    data[key] = list;
  }
  return { ...wf, nodes: wf.nodes.map((n) => (n.id === node.id ? { ...n, data: data as unknown as WorkflowNode["data"] } : n)) };
}

/** Kartu kembali persis seperti versi resmi (atau dihapus kalau kartu baru). */
function revertNode(wf: Workflow, nodeId: string, official: RepoDocument | null): Workflow {
  const off = official?.nodes.find((n) => n.id === nodeId);
  const local = wf.nodes.find((n) => n.id === nodeId);
  if (!off) {
    // kartu baru: buang beserta sambungannya
    return { ...wf, nodes: wf.nodes.filter((n) => n.id !== nodeId), edges: wf.edges.filter((e) => e.from !== nodeId && e.to !== nodeId) };
  }
  const restored = { id: off.id, type: off.type, position: { ...off.position }, data: officialData(off, local) } as unknown as WorkflowNode;
  if (local) return { ...wf, nodes: wf.nodes.map((n) => (n.id === nodeId ? restored : n)) };
  // kartu yang dihapus: tambahkan lagi, berikut sambungan resminya ke kartu yang masih ada
  const nodes = [...wf.nodes, restored];
  const ids = new Set(nodes.map((n) => n.id));
  const key = (e: Edge) => `${e.from}>${e.to}`;
  const have = new Set(wf.edges.map(key));
  const edges = [...wf.edges, ...official!.edges.filter((e) => (e.from === nodeId || e.to === nodeId) && ids.has(e.from) && ids.has(e.to) && !have.has(key(e)))];
  return { ...wf, nodes, edges };
}

export function revertChange(wf: Workflow, official: RepoDocument | null, op: RevertOp): Workflow {
  const offNode = (id: string) => official?.nodes.find((n) => n.id === id);
  switch (op.kind) {
    case "position": {
      const off = offNode(op.nodeId);
      if (!off) return wf;
      return { ...wf, nodes: wf.nodes.map((n) => (n.id === op.nodeId ? { ...n, position: { ...off.position } } : n)) };
    }
    case "positions":
      return { ...wf, nodes: wf.nodes.map((n) => (offNode(n.id) ? { ...n, position: { ...offNode(n.id)!.position } } : n)) };
    case "node":
      return revertNode(wf, op.nodeId, official);
    case "field": {
      const node = wf.nodes.find((n) => n.id === op.nodeId);
      const off = offNode(op.nodeId);
      if (!node || !off) return revertNode(wf, op.nodeId, official);
      return revertField(wf, node, off, op.path);
    }
    case "edge": {
      const inOfficial = official?.edges.some((e) => e.from === op.from && e.to === op.to);
      const inLocal = wf.edges.some((e) => e.from === op.from && e.to === op.to);
      if (inOfficial && !inLocal) return { ...wf, edges: [...wf.edges, { from: op.from, to: op.to }] };
      if (!inOfficial && inLocal) return { ...wf, edges: wf.edges.filter((e) => !(e.from === op.from && e.to === op.to)) };
      return wf;
    }
    case "var": {
      const off = official?.vars.find((v) => v.name === op.name);
      const mine = (wf.vars ?? []).find((v) => v.name === op.name);
      if (!off) return { ...wf, vars: (wf.vars ?? []).filter((v) => v.name !== op.name) };
      // variabel rahasia: nilai lokal tetap (versi resmi tidak menyimpannya)
      const v = off.secret && mine ? { ...clone(off), value: mine.value, values: mine.values } : clone(off);
      const vars = mine ? (wf.vars ?? []).map((x) => (x.name === op.name ? { ...x, ...v } : x)) : [...(wf.vars ?? []), v];
      return { ...wf, vars };
    }
    case "name":
      return official ? { ...wf, name: official.name } : wf;
    case "profiles":
      return official ? { ...wf, profiles: [...official.profiles] } : wf;
  }
}
