"use client";
import { useEditor } from "@/stores/editor";
import { cn } from "@/lib/utils";
import type { Edge } from "@/shared/types";
import { NODE_WIDTH, PORT_Y, wirePath } from "./geometry";

/** Kabel antar kartu. Klik kabel untuk menghapus sambungan. */
export function Wires({ pending }: { pending: { from: string; x: number; y: number } | null }) {
  const nodes = useEditor((s) => s.workflow.nodes);
  const edges = useEditor((s) => s.workflow.edges);
  const status = useEditor((s) => s.status);
  const disconnect = useEditor((s) => s.disconnect);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = (id: string) => {
    const n = byId.get(id)!;
    return { x: n.position.x + NODE_WIDTH, y: n.position.y + PORT_Y };
  };
  const inn = (id: string) => {
    const n = byId.get(id)!;
    return { x: n.position.x, y: n.position.y + PORT_Y };
  };
  const visible = edges.filter((e) => byId.has(e.from) && byId.has(e.to));

  return (
    <svg className="pointer-events-none absolute left-0 top-0 h-[4000px] w-[6000px] overflow-visible">
      {visible.map((e: Edge) => {
        const live = status[e.to] === "running";
        return (
          <path
            key={`${e.from}-${e.to}`}
            d={wirePath(out(e.from), inn(e.to))}
            onPointerDown={(ev) => {
              ev.stopPropagation();
              disconnect(e);
            }}
            className={cn(
              "pointer-events-[stroke] cursor-pointer fill-none hover:stroke-danger hover:[stroke-width:4]",
              live ? "stroke-accent [stroke-width:3.5]" : "stroke-muted [stroke-width:2.5]",
            )}
          />
        );
      })}
      {pending && byId.has(pending.from) && (
        <path d={wirePath(out(pending.from), pending)} className="fill-none" style={{ stroke: "var(--accent)", strokeWidth: 2.5, strokeDasharray: "6 5" }} />
      )}
    </svg>
  );
}
