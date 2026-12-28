"use client";
import { useEffect, useRef, useState } from "react";
import { useEditor } from "@/stores/editor";
import type { Edge, NodeType, WorkflowNode } from "@/shared/types";
import { LOOP_MIN_H, LOOP_MIN_W, loopMembers, nestedLoops } from "@/shared/loop";
import { LoopFrame } from "./LoopFrame";
import { cn } from "@/lib/utils";
import { NodeCard } from "./NodeCard";
import { DRAG_TYPE } from "./Palette";
import { WireMenu } from "./WireMenu";
import { Wires } from "./Wires";
import { fitView, nodeBox, snap, zoomAt } from "./geometry";
import { ZoomControls } from "./ZoomControls";

type Drag =
  | { kind: "pan"; sx: number; sy: number; moved: boolean }
  | { kind: "move"; sx: number; sy: number; origins: Record<string, { x: number; y: number }>; moved: boolean }
  | { kind: "box"; sx: number; sy: number; base: string[] }
  | { kind: "wire"; from: string }
  | { kind: "resize"; id: string; sx: number; sy: number; w0: number; h0: number; moved: boolean };

/**
 * Kanvas: geser latar, pilih dan pindahkan kartu (sendiri-sendiri atau berkelompok), tarik kabel,
 * dan terima kartu dari palet. Shift + klik / Shift + seret / klik dua kali Start = pilih banyak kartu.
 */
export function Canvas({ overlay }: { overlay?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [pending, setPending] = useState<{ from: string; x: number; y: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const [wireMenu, setWireMenu] = useState<{ edge: Edge; x: number; y: number } | null>(null);
  // kotak pilihan (Shift + seret di area kosong), dalam koordinat kanvas
  const [box, setBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const { nodes } = useEditor((s) => s.workflow);
  const pan = useEditor((s) => s.pan);
  const zoom = useEditor((s) => s.zoom);
  const selection = useEditor((s) => s.selection);
  const status = useEditor((s) => s.status);
  const loopProgress = useEditor((s) => s.loops);
  const { addNode, moveNodes, commitMove, select, toggleSelect, setSelection, selectFlow, setPan, setView, connect, removeSelection, disconnect } = useEditor.getState();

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
    if (target.closest("[data-run],[data-stop]")) return;
    const nodeEl = target.closest<HTMLElement>("[data-node]");
    const id = nodeEl?.dataset.node;
    setWireMenu(null);
    ref.current!.setPointerCapture(e.pointerId);

    if (id && target.dataset.port === "out") {
      drag.current = { kind: "wire", from: id };
      return;
    }
    // pegangan sudut kanan bawah kotak Ulangi: ubah ukuran bingkai
    const resizeId = target.dataset.resize;
    if (resizeId) {
      const n = useEditor.getState().workflow.nodes.find((x) => x.id === resizeId);
      if (!n) return;
      select(resizeId);
      const w = toWorld(e);
      const { w: w0, h: h0 } = nodeBox(n);
      drag.current = { kind: "resize", id: resizeId, sx: w.x, sy: w.y, w0, h0, moved: false };
      return;
    }
    if (id) {
      // Shift + klik: tambah / buang dari pilihan, tanpa menggeser
      if (e.shiftKey) {
        toggleSelect(id);
        return;
      }
      // klik kartu yang sudah terpilih: geser seluruh pilihan; kartu lain: pilih kartu itu saja
      const st = useEditor.getState();
      const moving = st.selection.includes(id) ? st.selection : [id];
      if (!st.selection.includes(id)) select(id);
      // kotak Ulangi ikut membawa kartu di dalamnya
      const members = loopMembers(st.workflow.nodes);
      const withInside = new Set(moving);
      for (const [child, loop] of members) if (moving.includes(loop)) withInside.add(child);
      const origins = Object.fromEntries(st.workflow.nodes.filter((n) => withInside.has(n.id)).map((n) => [n.id, { ...n.position }]));
      const w = toWorld(e);
      drag.current = { kind: "move", sx: w.x, sy: w.y, origins, moved: false };
      return;
    }
    // Shift + seret di area kosong: kotak pilihan (menambah ke pilihan yang ada)
    if (e.shiftKey) {
      const w = toWorld(e);
      drag.current = { kind: "box", sx: w.x, sy: w.y, base: useEditor.getState().selection };
      setBox({ x1: w.x, y1: w.y, x2: w.x, y2: w.y });
      return;
    }
    drag.current = { kind: "pan", sx: e.clientX - pan.x, sy: e.clientY - pan.y, moved: false };
    setPanning(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    pointer.current = { clientX: e.clientX, clientY: e.clientY };
    const d = drag.current;
    if (!d) return;
    if (d.kind === "move") {
      const w = toWorld(e);
      d.moved = true;
      // semua kartu bergeser sejauh yang sama, jadi susunannya tetap
      const dx = snap(w.x - d.sx), dy = snap(w.y - d.sy);
      moveNodes(Object.fromEntries(Object.entries(d.origins).map(([id, o]) => [id, { x: o.x + dx, y: o.y + dy }])));
    } else if (d.kind === "box") {
      const w = toWorld(e);
      setBox({ x1: d.sx, y1: d.sy, x2: w.x, y2: w.y });
    } else if (d.kind === "wire") {
      setPending({ from: d.from, ...toWorld(e) });
    } else if (d.kind === "resize") {
      const w = toWorld(e);
      d.moved = true;
      const width = Math.max(LOOP_MIN_W, snap(d.w0 + w.x - d.sx));
      const height = Math.max(LOOP_MIN_H, snap(d.h0 + w.y - d.sy));
      // seperti menggeser: diubah tanpa menyimpan, disimpan sekali saat dilepas
      useEditor.setState((s) => ({
        workflow: { ...s.workflow, nodes: s.workflow.nodes.map((n) => (n.id === d.id ? ({ ...n, data: { ...n.data, width, height } } as WorkflowNode) : n)) },
      }));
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
    } else if (d.kind === "move" || d.kind === "resize") {
      if (d.moved) commitMove();
    } else if (d.kind === "box") {
      const w = toWorld(e);
      setSelection([...d.base, ...nodesInBox(d.sx, d.sy, w.x, w.y)]);
      setBox(null);
    } else {
      setPanning(false);
      if (!d.moved) select(null);
    }
  }

  /** Kartu yang bersinggungan dengan kotak (koordinat kanvas); ukuran kartu diambil dari tampilannya. */
  function nodesInBox(x1: number, y1: number, x2: number, y2: number) {
    const [l, r, t, b] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
    return useEditor.getState().workflow.nodes
      .filter((n) => {
        const el = ref.current?.querySelector<HTMLElement>(`[data-node="${n.id}"]`);
        const box = n.type === "loop" ? nodeBox(n) : null;
        const w = box?.w ?? el?.offsetWidth ?? 236, h = box?.h ?? el?.offsetHeight ?? 56;
        return n.position.x < r && n.position.x + w > l && n.position.y < b && n.position.y + h > t;
      })
      .map((n) => n.id);
  }

  // klik dua kali kartu Start: pilih seluruh alurnya
  function onDoubleClick(e: React.MouseEvent) {
    // target event bisa kanvas (pointer ditangkap kanvas saat ditekan), jadi cari kartu di posisi kursor
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (hit?.closest("[data-run],[data-stop]")) return;
    const id = hit?.closest<HTMLElement>("[data-node]")?.dataset.node;
    if (id && useEditor.getState().workflow.nodes.find((n) => n.id === id)?.type === "start") selectFlow(id);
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

  // posisi pointer terakhir di kanvas: tempat kartu ditempel (Ctrl/⌘ + V)
  const pointer = useRef<{ clientX: number; clientY: number } | null>(null);

  // Ctrl/⌘ + C salin kartu terpilih, + V tempel di posisi pointer, + D duplikat, + A pilih semua
  // (kecuali sedang mengetik atau sedang memilih teks, misalnya di Log)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (!["c", "v", "d", "a"].includes(key)) return;
      const active = document.activeElement as HTMLElement | null;
      if (/INPUT|TEXTAREA|SELECT/.test(active?.tagName ?? "") || active?.isContentEditable) return;
      if (key === "c" && window.getSelection()?.toString()) return;
      const st = useEditor.getState();
      if (key === "c" && st.selection.length) st.copySelection();
      else if (key === "d" && st.selection.length) st.duplicateSelection();
      else if (key === "a") st.setSelection(st.workflow.nodes.map((n) => n.id));
      else if (key === "v") {
        const r = ref.current!.getBoundingClientRect();
        const p = pointer.current;
        const inside = p && p.clientX >= r.left && p.clientX <= r.right && p.clientY >= r.top && p.clientY <= r.bottom;
        const at = toWorld(inside ? p : { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
        // pointer di tengah kartu pertama yang ditempel (kartu kira-kira 236 × 56)
        if (!st.paste({ x: at.x - 118, y: at.y - 28 })) st.log("warn", "Belum ada kartu yang disalin. Pilih kartu, lalu tekan Ctrl/⌘ + C.");
      } else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Delete / Backspace: hapus garis yang menunya terbuka, atau kartu terpilih (kecuali sedang mengetik).
  // Escape menutup menu garis.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setWireMenu(null);
        if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName)) select(null);
        return;
      }
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName);
      if (typing) return;
      if (wireMenu) {
        disconnect(wireMenu.edge);
        setWireMenu(null);
        return;
      }
      removeSelection();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [removeSelection, disconnect, select, wireMenu]);

  // jumlah kartu di setiap kotak Ulangi
  const memberCount = new Map<string, number>();
  for (const loop of loopMembers(nodes).values()) memberCount.set(loop, (memberCount.get(loop) ?? 0) + 1);
  const nested = nestedLoops(nodes);

  return (
    <main
      ref={ref}
      className={cn("canvas-grid relative col-start-2 row-start-1 overflow-clip max-[900px]:col-start-1 max-[900px]:row-start-auto", panning ? "cursor-grabbing" : "cursor-grab")}
      // titik latar ikut bergeser dan membesar/mengecil
      style={{ backgroundSize: `${22 * zoom}px ${22 * zoom}px`, backgroundPosition: `${pan.x}px ${pan.y}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={onDoubleClick}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <div className="absolute inset-0 origin-top-left" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
        {/* kotak Ulangi di lapisan paling belakang, lalu kabel, lalu kartu */}
        {nodes
          .filter((n): n is WorkflowNode<"loop"> => n.type === "loop")
          .map((n) => (
            <LoopFrame key={n.id} node={n} selected={selection.includes(n.id)} status={status[n.id]} progress={loopProgress[n.id]} count={memberCount.get(n.id) ?? 0} nested={nested.has(n.id)} />
          ))}
        <Wires pending={pending} selected={wireMenu?.edge ?? null} onSelect={onSelectWire} />
        {nodes
          .filter((n) => n.type !== "loop")
          .map((n) => (
            <NodeCard key={n.id} node={n} selected={selection.includes(n.id)} status={status[n.id]} />
          ))}
        {box && (
          <div
            className="pointer-events-none absolute rounded border border-accent bg-accent/10"
            style={{ left: Math.min(box.x1, box.x2), top: Math.min(box.y1, box.y2), width: Math.abs(box.x2 - box.x1), height: Math.abs(box.y2 - box.y1) }}
          />
        )}
      </div>
      {wireMenu && <WireMenu edge={wireMenu.edge} x={wireMenu.x * zoom + pan.x} y={wireMenu.y * zoom + pan.y} onClose={() => setWireMenu(null)} />}
      <ZoomControls onZoom={(f) => zoomBy(f)} onReset={resetZoom} onFit={fit} />
      {nodes.length === 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center text-muted">Seret kartu dari kiri ke sini</div>}
      {overlay}
    </main>
  );
}
