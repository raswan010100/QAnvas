// Ringkasan satu baris untuk item yang dilipat (ItemCard), misalnya "noApp ← kolom Nomor Aplikasi".
import { ACTIONS, API_SAVE_SOURCES, COLUMN_KINDS, JOB_SAVE_SOURCES, OPS, READ_MODES, SAVE_MODES } from "@/shared/constants";
import type { ApiSave, DbQuery, GenColumn, JobSave, ReadExtract, ScenarioStep, SetVarItem, VerifyCondition } from "@/shared/types";

const label = (map: Record<string, string>, key: string | undefined) => (key && map[key]) || key || "";
const cut = (s: unknown, n = 48) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const join = (...parts: unknown[]) => parts.map((p) => cut(p)).filter(Boolean).join(" · ");
const v = (name: string | undefined) => (name?.trim() ? name.trim() : "(variabel belum diisi)");

export const summarize = {
  extract: (x: ReadExtract) => {
    const where =
      x.mode === "cell" ? `baris ${x.row || "?"}, kolom ${x.column || "?"}`
      : x.mode === "column" ? `kolom ${x.column || "?"}`
      : x.mode === "lookup" ? `${x.findColumn || "?"} = ${x.findValue || "?"} → ${x.column || "?"}`
      : label(READ_MODES, x.mode);
    return `${v(x.var)} ← ${cut(where)}`;
  },
  column: (c: GenColumn) => {
    const detail = c.kind === "pattern" || c.kind === "fixed" ? c.value : c.kind === "var" ? `{{${c.varName || "?"}.${c.varColumn || "?"}}}` : c.kind === "fake" ? c.fake : "";
    return join(c.name || "(tanpa nama)", label(COLUMN_KINDS, c.kind), detail);
  },
  query: (q: DbQuery) => join(q.sql || "(query kosong)", q.saveVar ? `→ ${q.saveVar} (${label(SAVE_MODES, q.saveMode)})` : ""),
  condition: (c: VerifyCondition) => join(`${cut(c.left, 28) || "?"} ${label(OPS, c.op)} ${cut(c.right, 28)}`),
  setvar: (x: SetVarItem) => `${v(x.var)} = ${cut(x.value) || "(kosong)"}`,
  apiSave: (s: ApiSave) => `${v(s.var)} ← ${label(API_SAVE_SOURCES, s.source)}${s.path ? ` ${cut(s.path, 30)}` : ""}`,
  jobSave: (s: JobSave) => `${v(s.var)} ← ${label(JOB_SAVE_SOURCES, s.source)}${s.pattern ? ` ${cut(s.pattern, 30)}` : ""}`,
  step: (s: ScenarioStep) => join(label(ACTIONS, s.action), s.value || s.xpath, s.var ? `→ ${s.var}` : ""),
};
