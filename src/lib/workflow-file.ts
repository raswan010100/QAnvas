// File workflow QAnvas (.json): export ke file dan baca file untuk import.
// Password, token, dan passphrase tidak pernah ikut di file export.
import { SECRET_FIELDS } from "@/shared/constants";
import type { Edge, Workflow, WorkflowNode } from "@/shared/types";
import { NODE_METAS } from "@/components/nodes/metas";

export interface WorkflowFile {
  name: string;
  nodes: WorkflowNode[];
  edges: Edge[];
}

/** Isi file export: workflow tanpa rahasia, ditandai sebagai file QAnvas. */
export function workflowFileText(wf: Workflow) {
  const nodes = wf.nodes.map((n) => {
    const data: Record<string, unknown> = { ...n.data };
    for (const k of SECRET_FIELDS) if (k in data) data[k] = "";
    return { ...n, data };
  });
  return JSON.stringify({ app: "QAnvas", version: 1, exportedAt: new Date().toISOString(), name: wf.name, nodes, edges: wf.edges }, null, 2);
}

/** Nama file dari nama workflow, misal "Uji saldo nasabah" → "uji-saldo-nasabah.json". */
export function workflowFileName(name: string) {
  const slug = name.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
  return `${slug || "workflow"}.json`;
}

/** Unduh workflow sebagai file .json. */
export function downloadWorkflow(wf: Workflow) {
  const blob = new Blob([workflowFileText(wf)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = workflowFileName(wf.name);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return a.download;
}

/** Baca dan periksa isi file import. Melempar Error berbahasa Indonesia kalau isinya tidak sesuai. */
export function parseWorkflowFile(text: string): WorkflowFile {
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error("file bukan JSON yang valid");
  }
  const o = j as Partial<WorkflowFile>;
  if (!o || typeof o !== "object" || !Array.isArray(o.nodes)) throw new Error('isi file bukan workflow QAnvas (tidak ada daftar "nodes")');
  const ids = new Set<string>();
  for (const [i, n] of o.nodes.entries()) {
    if (!n || typeof n.id !== "string" || typeof n.type !== "string") throw new Error(`kartu ke-${i + 1} tidak lengkap (id/type)`);
    if (!(n.type in NODE_METAS)) throw new Error(`kartu "${n.data?.name || n.id}" berjenis "${n.type}" yang tidak dikenal QAnvas ini`);
    if (ids.has(n.id)) throw new Error(`ada dua kartu dengan id "${n.id}"`);
    ids.add(n.id);
  }
  const edges = Array.isArray(o.edges) ? o.edges.filter((e) => e && ids.has(e.from) && ids.has(e.to)) : [];
  return { name: typeof o.name === "string" && o.name.trim() ? o.name : "Workflow impor", nodes: o.nodes, edges };
}
