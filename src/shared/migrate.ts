// Konversi workflow lama ke sintaks sekarang.
// Sintaks 1: kolom "Pola" di Generate File dan Set Variabel memakai kurung tunggal ({acak:13}, {nama}),
//            kolom lain memakai {{variabel}}; jenis kolom "Teks tetap" terpisah dari "Pola".
// Sintaks 2: semuanya {{ }}; "Teks tetap" digabung ke "Teks / pola".
import { upgradePattern } from "./pattern";

export const CURRENT_SYNTAX = 2;

type AnyWorkflow = { syntax?: number; nodes?: { type: string; data?: Record<string, unknown> }[] } & Record<string, unknown>;

/** Salinan workflow dengan sintaks terbaru (workflow yang sudah baru dikembalikan apa adanya). */
export function upgradeWorkflow<T extends AnyWorkflow>(wf: T): T {
  if (!wf || (wf.syntax ?? 1) >= CURRENT_SYNTAX) return wf;
  const nodes = (wf.nodes || []).map((n) => {
    const d = n.data;
    if (!d) return n;
    if (n.type === "generate" && Array.isArray(d.columns)) {
      const columns = d.columns.map((c: Record<string, unknown>) =>
        c.kind === "pattern" ? { ...c, value: upgradePattern(String(c.value ?? "")) } : c.kind === "fixed" ? { ...c, kind: "pattern" } : c,
      );
      return { ...n, data: { ...d, columns } };
    }
    if (n.type === "setvar" && Array.isArray(d.items)) {
      const items = d.items.map(({ mode, ...x }: Record<string, unknown>) =>
        mode === "pattern" ? { ...x, value: upgradePattern(String(x.value ?? "")) } : x,
      );
      return { ...n, data: { ...d, items } };
    }
    return n;
  });
  return { ...wf, nodes, syntax: CURRENT_SYNTAX };
}
