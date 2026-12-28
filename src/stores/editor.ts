// State editor: workflow yang sedang dibuka, pilihan kartu, dan hasil run (status, log, variabel).
import { create } from "zustand";
import type { Edge, LogLevel, LoopProgress, NodeDataMap, NodeStatus, NodeType, Workflow, WorkflowNode } from "@/shared/types";
import { loopMembers } from "@/shared/loop";
import { NODE_METAS, nodeDefaults } from "@/components/nodes/metas";
import { readGroup, writeGroup, type CopiedGroup, type CopiedNode } from "@/lib/card-clipboard";
import { SECRET_FIELDS } from "@/shared/constants";

/** Kartu-kartu terpilih untuk papan klip, beserta sambungan di antara mereka (tanpa penanda salinan lama). */
function groupOf(wf: Workflow, ids: string[]): CopiedGroup | null {
  const picked = new Set(ids);
  const nodes: CopiedNode[] = wf.nodes
    .filter((n) => picked.has(n.id))
    .map((n) => {
      const data = structuredClone(n.data) as unknown as Record<string, unknown>;
      delete data._copyFrom;
      return { id: n.id, type: n.type, data, position: { ...n.position } };
    });
  if (!nodes.length) return null;
  return { workflow: wf.id, nodes, edges: wf.edges.filter((e) => picked.has(e.from) && picked.has(e.to)) };
}

/** Kartu Start dan semua kartu yang tersambung ke bawahnya (sama dengan yang dijalankan tombol ▶). */
export function flowOf(wf: Workflow, startId: string): string[] {
  const seen = new Set<string>();
  const queue = [startId];
  // kotak Ulangi dan isinya dianggap satu: sampai ke salah satunya = sampai ke semuanya
  const members = loopMembers(wf.nodes);
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id) || !wf.nodes.some((n) => n.id === id)) continue;
    seen.add(id);
    wf.edges.filter((e) => e.from === id).forEach((e) => queue.push(e.to));
    const loop = members.get(id);
    if (loop) queue.push(loop);
    for (const [child, l] of members) if (l === id) queue.push(child);
  }
  return [...seen];
}

/** "Upload" → "Upload (salinan)", lalu "Upload (salinan 2)", … (tidak bertumpuk "(salinan) (salinan)") */
function copyName(name: string, taken: string[]) {
  const base = name.replace(/ \(salinan(?: \d+)?\)$/, "");
  for (let i = 1; ; i++) {
    const candidate = `${base} (salinan${i > 1 ? ` ${i}` : ""})`;
    if (!taken.includes(candidate)) return candidate;
  }
}

/** samaran isian rahasia dari server (lihat server/store.js) */
const MASK = "********";

export interface LogEntry {
  t: number;
  level: LogLevel;
  msg: string;
  /** run (kartu Start) yang menghasilkan baris ini; kosong = pesan sistem (bukan dari run) */
  startId?: string | null;
  startName?: string;
}

/** Satu run yang sedang / pernah berjalan dari sebuah kartu Start (beberapa alur bisa jalan bersamaan). */
export interface RunInfo {
  runId: string | null;
  running: boolean;
  /** nama kartu Start saat run dimulai */
  name: string;
}
export interface RunVar {
  type: string;
  preview: string;
  /** khusus daftar/tabel: nama kolom, jumlah baris, dan beberapa baris pertama */
  columns?: string[];
  count?: number;
  sample?: unknown[][];
}
export type SaveState = "idle" | "saving" | "saved" | "error";

interface EditorState {
  workflow: Workflow;
  pan: { x: number; y: number };
  /** skala kanvas, 1 = 100% */
  zoom: number;
  /** kartu yang sedang dibuka di panel kanan (hanya kalau tepat satu kartu dipilih) */
  selectedId: string | null;
  /** semua kartu terpilih (Shift + klik, Shift + seret, "Pilih alur", Ctrl/⌘ + A) */
  selection: string[];
  saveState: SaveState;
  /** naik setiap kali isi workflow berubah; dipakai autosave */
  revision: number;

  /** run per kartu Start (beberapa alur bisa berjalan bersamaan); status/logs/vars di bawah gabungan semua run */
  runs: Record<string, RunInfo>;
  status: Record<string, NodeStatus>;
  /** kemajuan kotak Ulangi per id kotak */
  loops: Record<string, LoopProgress>;
  logs: LogEntry[];
  vars: Record<string, RunVar>;

  load: (wf: Workflow) => void;
  restoreVars: () => void;
  setName: (name: string) => void;
  addNode: (type: NodeType, position: { x: number; y: number }) => void;
  updateNode: <T extends NodeType>(id: string, fn: (data: NodeDataMap[T]) => void) => void;
  /** pindahkan beberapa kartu sekaligus (selama digeser, belum disimpan) */
  moveNodes: (positions: Record<string, { x: number; y: number }>) => void;
  commitMove: () => void;
  removeNode: (id: string) => void;
  /** hapus semua kartu terpilih (Delete) */
  removeSelection: () => void;
  /** salin kartu terpilih ke papan klip (Ctrl/⌘ + C) */
  copySelection: () => void;
  /** tempel isi papan klip; pojok kiri atas kelompok di posisi ini (Ctrl/⌘ + V). false kalau kosong */
  paste: (position: { x: number; y: number }) => boolean;
  /** duplikat kartu terpilih di sebelahnya, tanpa mengubah papan klip (Ctrl/⌘ + D) */
  duplicateSelection: () => void;
  connect: (from: string, to: string) => void;
  disconnect: (edge: Edge) => void;
  replaceGraph: (graph: Pick<Workflow, "name" | "nodes" | "edges"> & Partial<Pick<Workflow, "vars" | "profiles" | "profile">>) => void;
  /** ubah seluruh workflow sekaligus (misal mengembalikan perubahan ke versi resmi); pilihan kartu dipertahankan kalau masih ada */
  patchWorkflow: (fn: (wf: Workflow) => Workflow) => void;
  /** ubah variabel workflow / profil lingkungan */
  setVarsConfig: (patch: Partial<Pick<Workflow, "vars" | "profiles" | "profile">>) => void;
  /** pilih satu kartu saja (null = kosongkan pilihan) */
  select: (id: string | null) => void;
  /** tambah / buang satu kartu dari pilihan (Shift + klik) */
  toggleSelect: (id: string) => void;
  setSelection: (ids: string[]) => void;
  /** pilih kartu Start beserta semua kartu di bawahnya */
  selectFlow: (startId: string) => void;
  setPan: (pan: { x: number; y: number }) => void;
  setView: (view: { pan: { x: number; y: number }; zoom: number }) => void;
  setSaveState: (s: SaveState) => void;

  /** mulai run dari kartu Start ini (name = nama kartu, untuk label log & toolbar) */
  startRun: (startId: string, name: string) => void;
  /** simpan id run yang diberi server */
  setRunId: (startId: string, runId: string) => void;
  /** tandai run alur ini selesai */
  finishRun: (startId: string) => void;
  log: (level: LogLevel, msg: string, t?: number, startId?: string | null, startName?: string) => void;
  setNodeStatus: (id: string, status: NodeStatus) => void;
  setLoopProgress: (id: string, p: LoopProgress) => void;
  setVar: (name: string, v: RunVar) => void;
}

const nextId = (nodes: WorkflowNode[]) => "n" + (1 + Math.max(0, ...nodes.map((n) => Number(n.id.replace(/\D/g, "")) || 0)));
const varsKey = (id: string) => `qaflow.vars.${id}`;

function loadVars(id: string): Record<string, RunVar> {
  try {
    return JSON.parse(localStorage.getItem(varsKey(id)) || "{}");
  } catch {
    return {};
  }
}

export const useEditor = create<EditorState>((set, get) => {
  /** Ubah workflow lalu tandai perlu disimpan. */
  const change = (fn: (wf: Workflow) => Workflow) =>
    set((s) => ({ workflow: fn(s.workflow), revision: s.revision + 1 }));

  /** Pilihan baru; panel kanan membuka kartu itu kalau tepat satu yang dipilih. */
  const choose = (ids: string[]) => {
    const selection = [...new Set(ids)];
    set({ selection, selectedId: selection.length === 1 ? selection[0] : null });
  };

  /**
   * Tempel kelompok kartu dengan pojok kiri atasnya di posisi ini, lalu pilih hasilnya.
   * Satu kartu diberi nama "… (salinan)"; dalam kelompok hanya kartu Start yang diganti namanya.
   */
  const placeGroup = (group: CopiedGroup | null, position: { x: number; y: number }) => {
    const items = (group?.nodes ?? []).filter((n) => n.type in NODE_METAS);
    if (!group || !items.length) return false;
    const { nodes } = get().workflow;
    const left = Math.min(...items.map((n) => n.position.x));
    const top = Math.min(...items.map((n) => n.position.y));
    // geser sedikit kalau tempat itu sudah ada kartu (misal menempel berkali-kali)
    const at = { x: Math.round(position.x), y: Math.round(position.y) };
    const occupied = (x: number, y: number) => nodes.some((n) => Math.abs(n.position.x - x) < 8 && Math.abs(n.position.y - y) < 8);
    while (items.some((n) => occupied(at.x + n.position.x - left, at.y + n.position.y - top))) {
      at.x += 32;
      at.y += 32;
    }
    const names = nodes.map((n) => n.data.name);
    let num = Number(nextId(nodes).slice(1));
    const ids = new Map<string, string>();
    const added = items.map((n) => {
      const id = `n${num++}`;
      ids.set(n.id, id);
      const data = structuredClone(n.data);
      if (items.length === 1 || n.type === "start") {
        data.name = copyName(String(data.name || "Kartu"), names);
        names.push(String(data.name));
      }
      // isian rahasia berisi ******** di browser; server mengambil nilai aslinya dari kartu asal
      if (SECRET_FIELDS.some((k) => data[k] === MASK)) data._copyFrom = { workflow: group.workflow, node: n.id };
      return { id, type: n.type, position: { x: at.x + n.position.x - left, y: at.y + n.position.y - top }, data } as unknown as WorkflowNode;
    });
    const edges = group.edges.filter((e) => ids.has(e.from) && ids.has(e.to)).map((e) => ({ from: ids.get(e.from)!, to: ids.get(e.to)! }));
    change((wf) => ({ ...wf, nodes: [...wf.nodes, ...added], edges: [...wf.edges, ...edges] }));
    choose(added.map((n) => n.id));
    return true;
  };

  return {
    workflow: { id: "", name: "", nodes: [], edges: [] },
    pan: { x: 40, y: 30 },
    zoom: 1,
    selectedId: null,
    selection: [],
    saveState: "idle",
    revision: 0,
    runs: {},
    status: {},
    loops: {},
    logs: [],
    vars: {},

    load: (wf) =>
      set({
        workflow: wf,
        selectedId: null,
        selection: [],
        revision: 0,
        saveState: "idle",
        runs: {},
        status: {},
        loops: {},
        logs: [{ t: Date.now(), level: "info", msg: "Siap. Tekan ▶ di kartu Start untuk menjalankan workflow." }],
        vars: {},
      }),

    // variabel run terakhir disimpan di browser; dipulihkan setelah halaman tampil
    restoreVars: () => set((s) => ({ vars: loadVars(s.workflow.id) })),

    setName: (name) => change((wf) => ({ ...wf, name })),

    addNode: (type, position) => {
      const id = nextId(get().workflow.nodes);
      change((wf) => ({ ...wf, nodes: [...wf.nodes, { id, type, position, data: nodeDefaults(type) } as WorkflowNode] }));
      choose([id]);
    },

    // data disalin dulu, lalu fungsi boleh langsung mengubah salinannya
    updateNode: (id, fn) =>
      change((wf) => ({
        ...wf,
        nodes: wf.nodes.map((n) => {
          if (n.id !== id) return n;
          const data = structuredClone(n.data);
          fn(data as never);
          return { ...n, data };
        }),
      })),

    // selama digeser posisi diubah tanpa menyimpan; commitMove menyimpan sekali di akhir
    moveNodes: (positions) =>
      set((s) => ({ workflow: { ...s.workflow, nodes: s.workflow.nodes.map((n) => (positions[n.id] ? { ...n, position: positions[n.id] } : n)) } })),
    commitMove: () => set((s) => ({ revision: s.revision + 1 })),

    removeNode: (id) => {
      change((wf) => ({
        ...wf,
        nodes: wf.nodes.filter((n) => n.id !== id),
        edges: wf.edges.filter((e) => e.from !== id && e.to !== id),
      }));
      choose([]);
    },

    removeSelection: () => {
      const gone = new Set(get().selection);
      if (!gone.size) return;
      change((wf) => ({
        ...wf,
        nodes: wf.nodes.filter((n) => !gone.has(n.id)),
        edges: wf.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to)),
      }));
      choose([]);
    },

    copySelection: () => {
      const group = groupOf(get().workflow, get().selection);
      if (!group) return;
      writeGroup(group);
      const what = group.nodes.length === 1 ? `Kartu "${group.nodes[0].data.name}"` : `${group.nodes.length} kartu`;
      get().log("info", `${what} disalin. Tekan Ctrl/⌘ + V untuk menempel (juga bisa di workflow lain).`);
    },

    paste: (position) => placeGroup(readGroup(), position),

    // duplikat tidak mengubah papan klip (yang disalin dengan Ctrl/⌘ + C tetap ada).
    // Satu kartu: tepat di sebelahnya. Beberapa kartu: di bawah kelompok aslinya.
    duplicateSelection: () => {
      const group = groupOf(get().workflow, get().selection);
      if (!group) return;
      const xs = group.nodes.map((n) => n.position.x);
      const ys = group.nodes.map((n) => n.position.y);
      const at =
        group.nodes.length === 1
          ? { x: xs[0] + 32, y: ys[0] + 32 }
          : { x: Math.min(...xs), y: Math.max(...ys) + 100 };
      placeGroup(group, at);
    },

    connect: (from, to) => {
      const { nodes, edges } = get().workflow;
      const target = nodes.find((n) => n.id === to);
      if (from === to || !target || target.type === "start" || edges.some((e) => e.from === from && e.to === to)) return;
      change((wf) => ({ ...wf, edges: [...wf.edges, { from, to }] }));
    },

    disconnect: (edge) => change((wf) => ({ ...wf, edges: wf.edges.filter((e) => !(e.from === edge.from && e.to === edge.to)) })),

    replaceGraph: (graph) => {
      change((wf) => ({ ...wf, ...graph }));
      choose([]);
      set({ status: {} });
    },

    patchWorkflow: (fn) => {
      change(fn);
      const ids = new Set(get().workflow.nodes.map((n) => n.id));
      choose(get().selection.filter((id) => ids.has(id)));
    },

    setVarsConfig: (patch) => change((wf) => ({ ...wf, ...patch })),

    select: (id) => choose(id ? [id] : []),
    toggleSelect: (id) => {
      const { selection } = get();
      choose(selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id]);
    },
    setSelection: (ids) => choose(ids),
    selectFlow: (startId) => {
      const ids = flowOf(get().workflow, startId);
      choose(ids);
      get().log("info", `Alur "${get().workflow.nodes.find((n) => n.id === startId)?.data.name}" dipilih: ${ids.length} kartu. Ctrl/⌘ + C untuk menyalin, Ctrl/⌘ + D untuk menduplikat.`);
    },
    setPan: (pan) => set({ pan }),
    setView: ({ pan, zoom }) => set({ pan, zoom }),
    setSaveState: (saveState) => set({ saveState }),

    startRun: (startId, name) =>
      set((s) => {
        // bersihkan status & log alur ini saja (run alur lain tetap berjalan)
        const flow = new Set(flowOf(s.workflow, startId));
        const status = { ...s.status };
        const loops = { ...s.loops };
        for (const id of flow) {
          delete status[id];
          delete loops[id];
        }
        status[startId] = "running";
        return {
          runs: { ...s.runs, [startId]: { runId: null, running: true, name } },
          status,
          loops,
          logs: s.logs.filter((l) => l.startId !== startId),
        };
      }),
    setRunId: (startId, runId) =>
      set((s) => (s.runs[startId] ? { runs: { ...s.runs, [startId]: { ...s.runs[startId], runId } } } : {})),
    finishRun: (startId) =>
      set((s) => {
        try {
          localStorage.setItem(varsKey(s.workflow.id), JSON.stringify(s.vars));
        } catch {}
        const info = s.runs[startId];
        return info ? { runs: { ...s.runs, [startId]: { ...info, running: false } } } : {};
      }),
    log: (level, msg, t = Date.now(), startId = null, startName) => set((s) => ({ logs: [...s.logs, { t, level, msg, startId, startName }] })),
    setNodeStatus: (id, status) => set((s) => ({ status: { ...s.status, [id]: status } })),
    setLoopProgress: (id, p) => set((s) => ({ loops: { ...s.loops, [id]: p } })),
    setVar: (name, v) => set((s) => ({ vars: { ...s.vars, [name]: v } })),
  };
});

/** Kartu yang sedang dipilih (atau null). */
export const useSelectedNode = () =>
  useEditor((s) => s.workflow.nodes.find((n) => n.id === s.selectedId) ?? null);
