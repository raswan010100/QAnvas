"use client";
// Tombol format untuk satu kolom Generate File (jendela format ada di components/format).
import type { GenColumn } from "@/shared/types";
import { FormatButton } from "@/components/format/FormatButton";
import { useSamples } from "@/components/format/useSamples";
import { parsePattern, samplePattern } from "@/shared/pattern";

/** Contoh nilai untuk kolom selain "Dari variabel" (yang memakai data run terakhir). */
function fallbackSamples(col: GenColumn): string[] {
  switch (col.kind) {
    case "number": return [String(col.min ?? 0), String(Math.round(((Number(col.min) || 0) + (Number(col.max) || 0)) / 2)), String(col.max ?? 1000)];
    case "seq": return [1, 2, 3].map((k) => String((Number(col.start) || 1) + (k - 1) * (Number(col.step) || 1)));
    case "fixed":
    case "pattern": {
      // contoh dari isinya; {{ }} yang belum punya nilai tampil sebagai ‹nama›
      const { tokens, errors } = parsePattern(String(col.value ?? ""));
      return errors.length ? [] : [samplePattern(tokens, 0), samplePattern(tokens, 1)].filter((x) => x && !x.includes("‹"));
    }
    case "list": return String(col.value ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5);
    case "fake": return ["Budi Santoso", "Sari Wulandari"];
    default: return [];
  }
}

export function ColumnFormat({ col, edit }: { col: GenColumn; edit: (patch: Partial<GenColumn>) => void }) {
  const fromRun = useSamples(col.kind === "var" && col.varName ? `{{${col.varName}${col.varColumn ? `.${col.varColumn}` : ""}}}` : undefined);
  const samples = col.kind === "var" ? fromRun : fallbackSamples(col);
  return <FormatButton value={col.fmt} onChange={(fmt) => edit({ fmt })} title={`Format kolom ${col.name || ""}`.trim()} samples={samples} />;
}
