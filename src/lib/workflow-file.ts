// File workflow QAnvas (.qanvas.json): export ke file dan baca file untuk import.
// Password, token, dan passphrase tidak pernah ikut di file export.
import { SECRET_FIELDS } from "@/shared/constants";
import type { Edge, Workflow, WorkflowNode } from "@/shared/types";
import type { WorkflowVar } from "@/shared/wfvars";
import { NODE_METAS } from "@/components/nodes/metas";
import { CURRENT_SYNTAX, upgradeWorkflow } from "@/shared/migrate";
import { QANVAS_EXT, isQanvasFileName, notQanvasFileMessage } from "@/shared/qanvas-file";

export interface WorkflowFile {
  name: string;
  nodes: WorkflowNode[];
  edges: Edge[];
  vars?: WorkflowVar[];
  profiles?: string[];
  profile?: string;
}

/** Isi file export: workflow tanpa rahasia, ditandai sebagai file QAnvas. */
export function workflowFileText(wf: Workflow) {
  const nodes = wf.nodes.map((n) => {
    const data: Record<string, unknown> = { ...n.data };
    for (const k of SECRET_FIELDS) if (k in data) data[k] = "";
    delete data._copyFrom; // penanda copy-paste, hanya berguna di aplikasi ini
    return { ...n, data };
  });
  // variabel rahasia ikut (namanya), tapi nilainya dikosongkan
  const vars = (wf.vars || []).map((v) => (v.secret ? { ...v, value: "", values: Object.fromEntries(Object.keys(v.values || {}).map((k) => [k, ""])) } : v));
  return JSON.stringify(
    { app: "QAnvas", version: 2, syntax: CURRENT_SYNTAX, exportedAt: new Date().toISOString(), name: wf.name, profiles: wf.profiles || [], profile: wf.profile || "", vars, nodes, edges: wf.edges },
    null,
    2,
  );
}

/** Nama file dari nama workflow, misal "Uji saldo nasabah" → "uji-saldo-nasabah.qanvas.json". */
export function workflowFileName(name: string) {
  const slug = name.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
  return `${slug || "workflow"}${QANVAS_EXT}`;
}

/** Hanya file .qanvas.json yang boleh diimpor. Melempar Error berisi pesan lengkap untuk pengguna. */
export function checkWorkflowFileName(name: string) {
  if (!isQanvasFileName(name)) throw new Error(notQanvasFileMessage(name));
}

/** Unduh workflow sebagai file .qanvas.json. */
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
    throw new Error("bukan JSON yang valid");
  }
  // file versi 1 memakai {acak:13} di Pola: ubah ke {{acak:13}}
  const raw = j as Partial<WorkflowFile> & { version?: number; syntax?: number };
  const o = raw && typeof raw === "object" && Array.isArray(raw.nodes)
    ? (upgradeWorkflow({ ...raw, syntax: raw.syntax ?? (Number(raw.version) >= 2 ? CURRENT_SYNTAX : 1) } as never) as Partial<WorkflowFile>)
    : raw;
  if (!o || typeof o !== "object" || !Array.isArray(o.nodes)) throw new Error('tidak ada daftar kartu "nodes"');
  if ((raw as { app?: unknown }).app !== "QAnvas") throw new Error('tidak ada penanda app "QAnvas"');
  const ids = new Set<string>();
  for (const [i, n] of o.nodes.entries()) {
    if (!n || typeof n.id !== "string" || typeof n.type !== "string") throw new Error(`kartu ke-${i + 1} tidak lengkap (id/type)`);
    if (!(n.type in NODE_METAS)) throw new Error(`kartu "${n.data?.name || n.id}" berjenis "${n.type}" yang tidak dikenal QAnvas ini`);
    if (ids.has(n.id)) throw new Error(`ada dua kartu dengan id "${n.id}"`);
    ids.add(n.id);
  }
  const edges = Array.isArray(o.edges) ? o.edges.filter((e) => e && ids.has(e.from) && ids.has(e.to)) : [];
  const vars = Array.isArray(o.vars)
    ? o.vars.filter((v) => v && typeof v.name === "string").map((v) => ({ name: v.name, value: String(v.value ?? ""), values: v.values && typeof v.values === "object" ? v.values : {}, secret: !!v.secret }))
    : [];
  const profiles = Array.isArray(o.profiles) ? o.profiles.filter((x): x is string => typeof x === "string") : [];
  return {
    name: typeof o.name === "string" && o.name.trim() ? o.name : "Workflow impor",
    // penanda copy-paste dari file tidak dipercaya: bisa menunjuk password kartu di workflow lain
    nodes: o.nodes.map((n) => {
      const { _copyFrom, ...data } = (n.data ?? {}) as unknown as Record<string, unknown>;
      void _copyFrom;
      return { ...n, data } as unknown as WorkflowNode;
    }),
    edges,
    vars,
    profiles,
    profile: typeof o.profile === "string" && profiles.includes(o.profile) ? o.profile : "",
  };
}
