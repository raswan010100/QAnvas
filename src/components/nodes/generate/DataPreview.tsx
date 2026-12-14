"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useEditor } from "@/stores/editor";
import { previewVars } from "./vars";
import { cn } from "@/lib/utils";
import type { GenerateData } from "@/shared/types";
import { Button } from "@/components/ui/button";

type Preview = Awaited<ReturnType<typeof api.previewData>>;

/** Tombol + tabel pratinjau 8 baris pertama. */
export function DataPreview({ data }: { data: GenerateData }) {
  const [result, setResult] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { values, counts } = previewVars(useEditor.getState().vars);
      setResult(await api.previewData(data, values, counts));
    } catch (e) {
      setError((e as Error).message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const bad = new Set(result?.badRows);
  return (
    <div className="mt-3">
      <Button onClick={load} disabled={loading}>{loading ? "Memuat…" : "Pratinjau data"}</Button>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      {result && (
        <>
          <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-line">
            <table className="w-max min-w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-canvas">
                <tr>{result.headers.map((h, i) => <th key={i} className="border-b border-line px-2 py-1 text-left">{h}</th>)}</tr>
              </thead>
              <tbody>
                {result.rows.map((row, i) => (
                  <tr key={i} className={cn(bad.has(i + 1) && "bg-danger/10")}>
                    {row.map((v, j) => (
                      <td key={j} title={String(v)} className="max-w-56 truncate whitespace-nowrap border-b border-line px-2 py-1">{String(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">
            {data.mode !== "manual" && <>Seed {result.seed}{data.seed === "" && " (acak; isi kolom Seed dengan angka ini agar run memakai data yang sama)"}. </>}
            Baris merah = data negatif.
            {result.sources?.some((s) => s.count !== null) && " Data variabel diambil dari run terakhir."}
          </p>
          {result.notes?.map((n) => <p key={n} className="mt-1 text-[11.5px] text-warning">{n}</p>)}
        </>
      )}
    </div>
  );
}
