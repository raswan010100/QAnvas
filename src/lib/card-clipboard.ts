// Papan klip kartu: disimpan di localStorage supaya bisa ditempel di workflow lain atau tab lain.
// Isinya sekelompok kartu (satu kartu atau satu alur) beserta sambungan di antara kartu-kartu itu.
// Field rahasia (password, token) tidak pernah ada di browser (berisi ********); server menyalinnya
// dari kartu asal saat kartu hasil tempel disimpan (lihat _copyFrom di server/store.js).
import type { Edge, NodeType } from "@/shared/types";

const KEY = "qanvas.clipboard";

export interface CopiedNode {
  /** id kartu asal di workflow asal */
  id: string;
  type: NodeType;
  data: Record<string, unknown>;
  position: { x: number; y: number };
}

export interface CopiedGroup {
  /** workflow asal, untuk menyalin isian rahasia di server */
  workflow: string;
  nodes: CopiedNode[];
  /** sambungan di antara kartu yang disalin (id kartu asal) */
  edges: Edge[];
}

export function writeGroup(group: CopiedGroup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(group));
  } catch {}
}

export function readGroup(): CopiedGroup | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!c || typeof c !== "object") return null;
    if (Array.isArray(c.nodes)) {
      const nodes = c.nodes.filter((n: CopiedNode) => n && typeof n.id === "string" && typeof n.type === "string" && n.data && typeof n.data === "object");
      const ids = new Set(nodes.map((n: CopiedNode) => n.id));
      const edges = Array.isArray(c.edges) ? c.edges.filter((e: Edge) => e && ids.has(e.from) && ids.has(e.to)) : [];
      return nodes.length ? { workflow: String(c.workflow || ""), nodes, edges } : null;
    }
    // format lama: satu kartu { type, data, from }
    if (typeof c.type === "string" && c.data && c.from) {
      return { workflow: String(c.from.workflow || ""), nodes: [{ id: String(c.from.node), type: c.type, data: c.data, position: { x: 0, y: 0 } }], edges: [] };
    }
    return null;
  } catch {
    return null;
  }
}
