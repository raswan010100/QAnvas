"use client";
import { NODE_METAS } from "@/components/nodes/metas";
import { useEditor } from "@/stores/editor";
import type { NodeType } from "@/shared/types";

export const DRAG_TYPE = "application/x-qaflow-node";

/** Daftar kartu yang bisa diseret ke kanvas (atau diklik dua kali). */
export function Palette() {
  const addNode = useEditor((s) => s.addNode);
  const pan = useEditor((s) => s.pan);

  return (
    <aside className="col-start-1 row-span-2 row-start-1 overflow-auto border-r border-line bg-panel p-3.5 max-[900px]:row-span-1 max-[900px]:row-start-auto max-[900px]:flex max-[900px]:gap-2">
      <h2 className="mb-2.5 font-display text-[13px] font-semibold text-muted max-[900px]:hidden">Kartu</h2>
      {(Object.keys(NODE_METAS) as NodeType[]).map((type) => {
        const m = NODE_METAS[type];
        const Icon = m.icon;
        return (
          <div
            key={type}
            draggable
            title={m.help.what}
            onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, type)}
            onDoubleClick={() => addNode(type, { x: 60 - pan.x + Math.random() * 80, y: 60 - pan.y + Math.random() * 80 })}
            className="mb-2 flex cursor-grab select-none items-center gap-2.5 rounded-xl border border-line bg-canvas p-2.5 hover:border-accent/50 max-[900px]:mb-0 max-[900px]:flex-none"
          >
            <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: m.color }}>
              <Icon className="size-4" />
            </span>
            <div className="leading-tight">
              {m.title}
              <small className="block text-xs text-muted">{m.description}</small>
            </div>
          </div>
        );
      })}
      <p className="mt-3.5 text-xs text-muted max-[900px]:hidden">
        Seret kartu ke kanvas (atau klik dua kali). Tarik dari titik kanan ke titik kiri kartu lain untuk menyambung. Klik garis lalu pilih “Hapus garis” untuk memutus sambungan. Seret latar atau scroll untuk menggeser kanvas, Ctrl/⌘ + scroll untuk zoom, tekan Delete untuk menghapus kartu. Perubahan tersimpan otomatis.
      </p>
    </aside>
  );
}
