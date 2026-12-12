"use client";
import { NODE_METAS } from "@/components/nodes/metas";
import { cn } from "@/lib/utils";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { useEditor } from "@/stores/editor";
import { useLayout } from "@/stores/layout";
import type { NodeType } from "@/shared/types";

export const DRAG_TYPE = "application/x-qaflow-node";

/** Daftar kartu yang bisa diseret ke kanvas (atau diklik dua kali). */
export function Palette() {
  const addNode = useEditor((s) => s.addNode);
  const pan = useEditor((s) => s.pan);
  // diperkecil = hanya ikon; kartu tetap bisa diseret atau diklik dua kali
  const open = useLayout((s) => s.leftOpen);

  return (
    <aside
      className={cn(
        "col-start-1 row-span-2 row-start-1 overflow-y-auto overflow-x-hidden border-r border-line bg-panel max-[900px]:row-span-1 max-[900px]:row-start-auto max-[900px]:flex max-[900px]:gap-2 max-[900px]:overflow-x-auto max-[900px]:p-3.5",
        open ? "p-3.5" : "px-2 py-3",
      )}
    >
      <div className={cn("mb-2.5 flex items-center max-[900px]:hidden", open ? "justify-between" : "justify-center")}>
        {open && <h2 className="font-display text-[13px] font-semibold text-muted">Kartu</h2>}
        <PanelToggle side="left" className={open ? "-mr-1.5" : ""} />
      </div>
      {(Object.keys(NODE_METAS) as NodeType[]).map((type) => {
        const m = NODE_METAS[type];
        const Icon = m.icon;
        return (
          <div
            key={type}
            draggable
            title={open ? m.help.what : `${m.title}: ${m.help.what}`}
            aria-label={m.title}
            onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, type)}
            onDoubleClick={() => addNode(type, { x: 60 - pan.x + Math.random() * 80, y: 60 - pan.y + Math.random() * 80 })}
            className={cn(
              "mb-2 flex cursor-grab select-none items-center gap-2.5 rounded-xl border border-line bg-canvas hover:border-accent/50 max-[900px]:mb-0 max-[900px]:flex-none max-[900px]:p-2.5",
              open ? "p-2.5" : "justify-center p-1.5",
            )}
          >
            <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: m.color }}>
              <Icon className="size-4" />
            </span>
            <div className={cn("leading-tight", !open && "hidden max-[900px]:block")}>
              {m.title}
              <small className="block text-xs text-muted">{m.description}</small>
            </div>
          </div>
        );
      })}
      <p className={cn("mt-3.5 text-xs text-muted max-[900px]:hidden", !open && "hidden")}>
        Seret kartu ke kanvas (atau klik dua kali). Tarik dari titik kanan ke titik kiri kartu lain untuk menyambung. Klik garis lalu pilih “Hapus garis” untuk memutus sambungan. Seret latar atau scroll untuk menggeser kanvas, Ctrl/⌘ + scroll untuk zoom, tekan Delete untuk menghapus kartu. Perubahan tersimpan otomatis.
      </p>
    </aside>
  );
}
