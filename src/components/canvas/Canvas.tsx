"use client";
import { useEffect, useRef, useState } from "react";
import { useEditor } from "@/stores/editor";
import type { Edge, NodeType } from "@/shared/types";
import { cn } from "@/lib/utils";
import { NodeCard } from "./NodeCard";
import { DRAG_TYPE } from "./Palette";
import { WireMenu } from "./WireMenu";
import { Wires } from "./Wires";
import { fitView, snap, zoomAt } from "./geometry";
import { ZoomControls } from "./ZoomControls";

type Drag =
  | { kind: "pan"; sx: number; sy: number; moved: boolean }
  | { kind: "move"; id: string; dx: number; dy: number; moved: boolean }
  | { kind: "wire"; from: string };

/** Kanvas: geser latar, pindahkan kartu, tarik kabel, dan terima kartu dari palet. */
export function Canvas({ overlay }: { overlay?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [pending, setPending] = useState<{ from: string; x: number; y: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const [wireMenu, setWireMenu] = useState<{ edge: Edge; x: number; y: number } | null>(null);

  const { nodes } = useEditor((s) => s.workflow);
  const pan = useEditor((s) => s.pan);
  const zoom = useEditor((s) => s.zoom);
  const selectedId = useEditor((s) => s.selectedId);
  const status = useEditor((s) => s.status);
  const { addNode, moveNode, commitMove, select, setPan, setView, connect, removeNode, disconnect } = useEditor.getState();

  // posisi pointer dalam koordinat kanvas (setelah digeser dan di-zoom)
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    const { pan: p, zoom: z } = useEditor.getState();
    return { x: (e.clientX - r.left - p.x) / z, y: (e.clientY - r.top - p.y) / z };
  };

  // zoom berpusat di titik layar (px, py), relatif terhadap kanvas; default tengah kanvas
  const zoomBy = (factor: number, px?: number, py?: number) => {
    const r = ref.current!.getBoundingClientRect();
    const s = useEditor.getState();
    setView(zoomAt(s, s.zoom * factor, px ?? r.width / 2, py ?? r.height / 2));
  };
  const resetZoom = () => {
    const r = ref.current!.getBoundingClientRect();
    const s = useEditor.getState();
    setView(zoomAt(s, 1, r.width / 2, r.height / 2));
  };
  const fit = () => {
    const r = ref.current!.getBoundingClientRect();
    setView(fitView(useEditor.getState().workflow.nodes, r.width, r.height));
  };

  function onPointerDown(e: React.PointerEvent) {
    const target = e.target as HTMLElement;
    // tombol ▶ di kartu Start: biarkan jadi klik biasa, jangan mulai geser kartu
    if (target.closest("[data-run]")) return;
    const nodeEl = target.closest<HTMLElement>("[data-node]");
    const id = nodeEl?.dataset.node;
    setWireMenu(null);
    ref.current!.setPointerCapture(e.pointerId);

    if (id && target.dataset.port === "out") {
      drag.current = { kind: "wire", from: id };
      return;
    }
    if (id) {
      const node = useEditor.getState().workflow.nodes.find((n) => n.id === id)!;
      const w = toWorld(e);
      drag.current = { kind: "move", id, dx: w.x - node.position.x, dy: w.y - node.position.y, moved: false };
      select(id);
      return;
    }
    drag.current = { kind: "pan", sx: e.clientX - pan.x, sy: e.clientY - pan.y, moved: false };
    setPanning(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "move") {
      const w = toWorld(e);
      d.moved = true;
      moveNode(d.id, { x: snap(w.x - d.dx), y: snap(w.y - d.dy) });
    } else if (d.kind === "wire") {
      setPending({ from: d.from, ...toWorld(e) });
    } else {
      d.moved = true;
      setPan({ x: e.clientX - d.sx, y: e.clientY - d.sy });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "wire") {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-node]");
      if (target?.dataset.node) connect(d.from, target.dataset.node);
      setPending(null);
    } else if (d.kind === "move") {
      if (d.moved) commitMove();
    } else {
      setPanning(false);
      if (!d.moved) select(null);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const type = e.dataTransfer.getData(DRAG_TYPE) as NodeType;
    if (!type) return;
    const w = toWorld(e);
    addNode(type, { x: snap(w.x - 110), y: snap(w.y - 25) });
  }

  function onSelectWire(edge: Edge, e: React.PointerEvent) {
    select(null);
    setWireMenu({ edge, ...toWorld(e) });
  }

  // Scroll = geser kanvas; Ctrl/⌘ + scroll (atau pinch trackpad) = zoom di posisi kursor.
  // Listener dipasang manual karena perlu passive: false untuk preventDefault.
  useEffect(() => {
    const el = ref.current!;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest("[data-no-canvas-wheel]")) return;
      e.preventDefault();
      const s = useEditor.getState();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        setView(zoomAt(s, s.zoom * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top));
      } else {
        setPan({ x: s.pan.x - e.deltaX, y: s.pan.y - e.deltaY });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setView, setPan]);

  // Ctrl/⌘ + / − / 0 untuk zoom (menggantikan zoom halaman browser)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "=" || e.key === "+") zoomBy(1.2);
      else if (e.key === "-") zoomBy(1 / 1.2);
      else if (e.key === "0") resetZoom();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Delete / Backspace: hapus garis yang menunya terbuka, atau kartu terpilih (kecuali sedang mengetik).
  // Escape menutup menu garis.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setWireMenu(null);
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName);
      if (typing) return;
      if (wireMenu) {
        disconnect(wireMenu.edge);
        setWireMenu(null);
        return;
      }
      const id = useEditor.getState().selectedId;
      if (id) removeNode(id);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [removeNode, disconnect, wireMenu]);

  return (
    <main
      ref={ref}
      className={cn("canvas-grid relative col-start-2 row-start-1 overflow-clip max-[900px]:col-start-1 max-[900px]:row-start-auto", panning ? "cursor-grabbing" : "cursor-grab")}
      // titik latar ikut bergeser dan membesar/mengecil
      style={{ backgroundSize: `${22 * zoom}px ${22 * zoom}px`, backgroundPosition: `${pan.x}px ${pan.y}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <div className="absolute inset-0 origin-top-left" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
        <Wires pending={pending} selected={wireMenu?.edge ?? null} onSelect={onSelectWire} />
        {nodes.map((n) => (
          <NodeCard key={n.id} node={n} selected={n.id === selectedId} status={status[n.id]} />
        ))}
      </div>
      {wireMenu && <WireMenu edge={wireMenu.edge} x={wireMenu.x * zoom + pan.x} y={wireMenu.y * zoom + pan.y} onClose={() => setWireMenu(null)} />}
      <ZoomControls onZoom={(f) => zoomBy(f)} onReset={resetZoom} onFit={fit} />
      {nodes.length === 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center text-muted">Seret kartu dari kiri ke sini</div>}
      {overlay}
    </main>
  );
}
