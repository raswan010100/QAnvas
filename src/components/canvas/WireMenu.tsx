"use client";
import { Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/stores/editor";
import type { Edge } from "@/shared/types";

/** Menu kecil yang muncul di titik garis yang diklik. */
export function WireMenu({ edge, x, y, onClose }: { edge: Edge; x: number; y: number; onClose: () => void }) {
  const nodes = useEditor((s) => s.workflow.nodes);
  const disconnect = useEditor((s) => s.disconnect);
  const name = (id: string) => nodes.find((n) => n.id === id)?.data.name ?? id;

  return (
    <div
      role="menu"
      aria-label="Menu garis"
      className="absolute z-20 w-56 -translate-x-1/2 translate-y-2 cursor-default rounded-xl border border-line bg-panel p-2 text-[13px] shadow-lg"
      style={{ left: x, top: y }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-start gap-1 px-1">
        <span className="min-w-0 flex-1 text-xs text-muted">
          Sambungan
          <b className="block truncate text-ink" title={`${name(edge.from)} → ${name(edge.to)}`}>{name(edge.from)} → {name(edge.to)}</b>
        </span>
        <Button size="icon" variant="ghost" className="size-6" onClick={onClose} aria-label="Tutup menu"><X className="size-3.5" /></Button>
      </div>
      <Button
        role="menuitem"
        variant="danger"
        size="sm"
        className="w-full justify-start"
        autoFocus
        onClick={() => {
          disconnect(edge);
          onClose();
        }}
      >
        <Trash2 className="size-3.5" /> Hapus garis
      </Button>
    </div>
  );
}
