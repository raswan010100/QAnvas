"use client";
// Contoh nilai untuk jendela Format, diambil dari variabel run terakhir.
import { useMemo } from "react";
import { useEditor } from "@/stores/editor";

const VAR_EXPR = /^\{\{\s*([A-Za-z_][A-Za-z0-9_]*)(?:\.([^{}[\]]+))?\s*\}\}$/;
const text = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

/**
 * Maksimal 5 contoh untuk ekspresi "{{nama}}" atau "{{tabel.kolom}}".
 * Variabel daftar/tabel memakai baris contohnya; nilai tunggal memakai pratinjaunya.
 */
export function useSamples(expr: string | undefined): string[] {
  const m = String(expr ?? "").trim().match(VAR_EXPR);
  const v = useEditor((s) => (m ? s.vars[m[1]] : undefined));
  const column = m?.[2]?.trim();
  return useMemo(() => {
    if (!v) return [];
    if (v.columns && v.sample?.length) {
      const i = column ? v.columns.findLastIndex((c) => c.toLowerCase() === column.toLowerCase()) : 0;
      if (i < 0) return [];
      return v.sample.map((r) => text(r[i])).filter((x) => x !== "").slice(0, 5);
    }
    if (column) return [];
    // pratinjau teks berbentuk "…" (dengan kutip)
    const p = v.preview ?? "";
    return [p.startsWith('"') && p.endsWith('"') ? p.slice(1, -1) : p].filter(Boolean);
  }, [v, column]);
}
