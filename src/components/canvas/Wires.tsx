"use client";
import { useEditor } from "@/stores/editor";
import { cn } from "@/lib/utils";
import type { Edge } from "@/shared/types";
import { PORT_Y, nodeBox, wirePath } from "./geometry";

const sameEdge = (a: Edge | null, b: Edge) => !!a && a.from === b.from && a.to === b.to;

/**
 * Kabel antar kartu. Klik kabel memanggil onSelect (Canvas lalu menampilkan menu "Hapus garis").
 * Setiap kabel punya garis transparan yang lebih tebal supaya mudah diklik.
 */
export function Wires({ pending, selected, onSelect }: {
  pending: { from: string; x: number; y: number } | null;
  selected: Edge | null;
  onSelect: (edge: Edge, e: React.PointerEvent) => void;
}) {
  const nodes = useEditor((s) => s.workflow.nodes);
  const edges = useEditor((s) => s.workflow.edges);
  const status = useEditor((s) => s.status);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = (id: string) => {
    const n = byId.get(id)!;
    // kotak Ulangi: titik keluar di tepi kanan bingkai
    return { x: n.position.x + nodeBox(n).w, y: n.position.y + PORT_Y };
  };
  const inn = (id: string) => {
    const n = byId.get(id)!;
    return { x: n.position.x, y: n.position.y + PORT_Y };
  };

  return (
    <svg className="pointer-events-none absolute left-0 top-0 h-[4000px] w-[6000px] overflow-visible">
      {edges
        .filter((e) => byId.has(e.from) && byId.has(e.to))
        .map((e) => {
          const d = wirePath(out(e.from), inn(e.to));
          const isSelected = sameEdge(selected, e);
          const live = status[e.to] === "running";
          return (
            <g key={`${e.from}-${e.to}`} className="group">
              <path
                d={d}
                className={cn(
                  "fill-none",
                  isSelected ? "stroke-danger [stroke-width:3.5]" : live ? "stroke-accent [stroke-width:3.5]" : "stroke-muted [stroke-width:2.5]",
                  !isSelected && "group-hover:stroke-danger group-hover:[stroke-width:3.5]",
                )}
              />
              {/* area klik yang lebar, tidak terlihat */}
              <path
                d={d}
                data-wire
                onPointerDown={(ev) => {
                  ev.stopPropagation();
                  onSelect(e, ev);
                }}
                className="cursor-pointer fill-none stroke-transparent [stroke-width:16]"
                // svg induknya pointer-events:none; garis ini tetap bisa diklik pada area stroke-nya
                style={{ pointerEvents: "stroke" }}
              >
                <title>Klik untuk membuka menu garis</title>
              </path>
            </g>
          );
        })}
      {pending && byId.has(pending.from) && (
        <path d={wirePath(out(pending.from), pending)} className="fill-none" style={{ stroke: "var(--accent)", strokeWidth: 2.5, strokeDasharray: "6 5" }} />
      )}
    </svg>
  );
}
