"use client";
import { Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/stores/editor";

/** Tombol zoom di pojok kanan bawah kanvas. */
export function ZoomControls({ onZoom, onReset, onFit }: { onZoom: (factor: number) => void; onReset: () => void; onFit: () => void }) {
  const zoom = useEditor((s) => s.zoom);
  return (
    <div
      className="absolute bottom-3 right-3 z-10 flex items-center gap-0.5 rounded-xl border border-line bg-panel p-1 shadow-md"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Button size="icon" variant="ghost" onClick={() => onZoom(1 / 1.2)} title="Perkecil (Ctrl/⌘ −)" aria-label="Perkecil"><Minus className="size-4" /></Button>
      <button
        type="button"
        onClick={onReset}
        className="min-w-14 rounded-md px-1 text-center font-mono text-xs text-muted hover:text-ink"
        title="Kembali ke 100% (Ctrl/⌘ 0)"
        aria-label={`Zoom ${Math.round(zoom * 100)}%, klik untuk 100%`}
      >
        {Math.round(zoom * 100)}%
      </button>
      <Button size="icon" variant="ghost" onClick={() => onZoom(1.2)} title="Perbesar (Ctrl/⌘ +)" aria-label="Perbesar"><Plus className="size-4" /></Button>
      <span className="mx-0.5 h-5 w-px bg-line" />
      <Button size="icon" variant="ghost" onClick={onFit} title="Paskan semua kartu ke layar" aria-label="Paskan ke layar"><Maximize className="size-4" /></Button>
    </div>
  );
}
