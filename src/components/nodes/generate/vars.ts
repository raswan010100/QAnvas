"use client";
// Variabel daftar/tabel dari run terakhir, untuk kartu Generate File:
// daftar nama kolom di form dan data contoh untuk pratinjau.
import { useMemo } from "react";
import { useEditor, type RunVar } from "@/stores/editor";

export interface TableVar {
  name: string;
  columns: string[];
  count: number;
}

/** Variabel dari run terakhir yang berisi daftar atau tabel. */
export function useTableVars(): TableVar[] {
  const vars = useEditor((s) => s.vars);
  return useMemo(
    () =>
      Object.entries(vars)
        .filter(([, v]) => Array.isArray(v.columns))
        .map(([name, v]) => ({ name, columns: v.columns!, count: v.count ?? 0 })),
    [vars],
  );
}

/** Isi variabel untuk dikirim ke API pratinjau: contoh barisnya + jumlah baris aslinya. */
export function previewVars(vars: Record<string, RunVar>) {
  const values: Record<string, unknown> = {};
  const counts: Record<string, number> = {};
  for (const [name, v] of Object.entries(vars)) {
    if (!v.columns || !v.sample) continue;
    values[name] = { columns: v.columns, rows: v.sample };
    counts[name] = v.count ?? v.sample.length;
  }
  return { values, counts };
}
