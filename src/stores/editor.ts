// State editor: workflow yang sedang dibuka, pilihan kartu, dan hasil run (status, log, variabel).
import { create } from "zustand";
import type { Edge, LogLevel, NodeDataMap, NodeStatus, NodeType, Workflow, WorkflowNode } from "@/shared/types";
import { nodeDefaults } from "@/components/nodes/metas";

export interface LogEntry {
  t: number;
  level: LogLevel;
  msg: string;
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
  selectedId: string | null;
  saveState: SaveState;
  /** naik setiap kali isi workflow berubah; dipakai autosave */
  revision: number;

  running: boolean;
  /** kartu Start yang sedang dijalankan */
  runningStart: string | null;
  status: Record<string, NodeStatus>;
  logs: LogEntry[];
  vars: Record<string, RunVar>;

  load: (wf: Workflow) => void;
  restoreVars: () => void;
  setName: (name: string) => void;
  addNode: (type: NodeType, position: { x: number; y: number }) => void;
  updateNode: <T extends NodeType>(id: string, fn: (data: NodeDataMap[T]) => void) => void;
  moveNode: (id: string, position: { x: number; y: number }) => void;
  commitMove: () => void;
  removeNode: (id: string) => void;
  connect: (from: string, to: string) => void;
  disconnect: (edge: Edge) => void;
  replaceGraph: (graph: Pick<Workflow, "name" | "nodes" | "edges"> & Partial<Pick<Workflow, "vars" | "profiles" | "profile">>) => void;
  /** ubah variabel workflow / profil lingkungan */
  setVarsConfig: (patch: Partial<Pick<Workflow, "vars" | "profiles" | "profile">>) => void;
  select: (id: string | null) => void;
  setPan: (pan: { x: number; y: number }) => void;
  setView: (view: { pan: { x: number; y: number }; zoom: number }) => void;
  setSaveState: (s: SaveState) => void;

  startRun: (startId: string) => void;
  finishRun: () => void;
  log: (level: LogLevel, msg: string, t?: number) => void;
  setNodeStatus: (id: string, status: NodeStatus) => void;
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

  return {
    workflow: { id: "", name: "", nodes: [], edges: [] },
    pan: { x: 40, y: 30 },
    zoom: 1,
    selectedId: null,
    saveState: "idle",
    revision: 0,
    running: false,
    runningStart: null,
    status: {},
    logs: [],
    vars: {},

    load: (wf) =>
      set({
        workflow: wf,
        selectedId: null,
        revision: 0,
        saveState: "idle",
        status: {},
        logs: [{ t: Date.now(), level: "info", msg: "Siap. Tekan ▶ di kartu Start untuk menjalankan workflow." }],
        vars: {},
      }),

    // variabel run terakhir disimpan di browser; dipulihkan setelah halaman tampil
    restoreVars: () => set((s) => ({ vars: loadVars(s.workflow.id) })),

    setName: (name) => change((wf) => ({ ...wf, name })),

    addNode: (type, position) => {
      const id = nextId(get().workflow.nodes);
      change((wf) => ({ ...wf, nodes: [...wf.nodes, { id, type, position, data: nodeDefaults(type) } as WorkflowNode] }));
      set({ selectedId: id });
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
    moveNode: (id, position) =>
      set((s) => ({ workflow: { ...s.workflow, nodes: s.workflow.nodes.map((n) => (n.id === id ? { ...n, position } : n)) } })),
    commitMove: () => set((s) => ({ revision: s.revision + 1 })),

    removeNode: (id) => {
      change((wf) => ({
        ...wf,
        nodes: wf.nodes.filter((n) => n.id !== id),
        edges: wf.edges.filter((e) => e.from !== id && e.to !== id),
      }));
      set({ selectedId: null });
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
      set({ selectedId: null, status: {} });
    },

    setVarsConfig: (patch) => change((wf) => ({ ...wf, ...patch })),

    select: (selectedId) => set({ selectedId }),
    setPan: (pan) => set({ pan }),
    setView: ({ pan, zoom }) => set({ pan, zoom }),
    setSaveState: (saveState) => set({ saveState }),

    startRun: (startId) => set({ running: true, runningStart: startId, status: {}, logs: [], vars: {} }),
    finishRun: () => {
      const { workflow, vars } = get();
      try {
        localStorage.setItem(varsKey(workflow.id), JSON.stringify(vars));
      } catch {}
      set({ running: false, runningStart: null });
    },
    log: (level, msg, t = Date.now()) => set((s) => ({ logs: [...s.logs, { t, level, msg }] })),
    setNodeStatus: (id, status) => set((s) => ({ status: { ...s.status, [id]: status } })),
    setVar: (name, v) => set((s) => ({ vars: { ...s.vars, [name]: v } })),
  };
});

/** Kartu yang sedang dipilih (atau null). */
export const useSelectedNode = () =>
  useEditor((s) => s.workflow.nodes.find((n) => n.id === s.selectedId) ?? null);
