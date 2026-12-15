"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, GripVertical, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/**
 * Kartu kecil untuk item dalam daftar (langkah, kolom, query, kondisi, …)
 * dengan tombol lipat / naik / turun / hapus. Saat dilipat hanya judul dan ringkasan satu baris
 * yang terlihat; isinya tetap ada (tersembunyi) supaya pencarian di panel masih menemukannya.
 * Dengan `drag`, item bisa diseret lewat pegangan ⋮⋮ lalu dilepas di atas / bawah item lain dalam daftar yang sama.
 */
export function ItemCard({ title, accent, onMove, onRemove, collapsed = false, onToggle, summary, drag, children }: {
  title: React.ReactNode;
  accent: string;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  /** dilipat: isi disembunyikan, ringkasan ditampilkan */
  collapsed?: boolean;
  onToggle?: () => void;
  /** satu baris yang tampil saat dilipat, misalnya "noApp ← kolom Nomor Aplikasi" */
  summary?: React.ReactNode;
  /** seret dan lepas: group = nama daftar (item hanya bisa dilepas di daftar yang sama), index = posisi item ini */
  drag?: { group: string; index: number; onMove: (from: number, to: number) => void };
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  // posisi garis penanda saat item lain diseret di atas item ini
  const [dropAt, setDropAt] = useState<"before" | "after" | null>(null);
  const [dragging, setDragging] = useState(false);
  const mime = drag ? `application/x-qanvas-item-${drag.group.toLowerCase()}` : "";
  const sameList = (e: React.DragEvent) => !!drag && e.dataTransfer.types.includes(mime);
  const half = (e: React.DragEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientY < r.top + r.height / 2 ? "before" : "after";
  };
  // pencarian di panel kanan minta item ini dibuka kalau hasilnya ada di dalam
  useEffect(() => {
    const el = root.current;
    if (!el || !collapsed || !onToggle) return;
    const open = () => onToggle();
    el.addEventListener("qa-expand", open);
    return () => el.removeEventListener("qa-expand", open);
  }, [collapsed, onToggle]);

  const Chevron = collapsed ? ChevronRight : ChevronDown;
  return (
    <div
      ref={root}
      data-item-collapsed={collapsed || undefined}
      className={cn("relative mb-2 rounded-xl border border-l-[3px] border-line bg-canvas p-2.5", !collapsed && "space-y-1.5", dragging && "opacity-40")}
      style={{ borderLeftColor: accent }}
      // hanya bisa diseret lewat pegangan: draggable dinyalakan saat pegangan ditekan
      onDragStart={(e) => {
        if (!drag || !root.current?.draggable) return;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(mime, String(drag.index));
        setDragging(true);
      }}
      onDragEnd={() => {
        if (root.current) root.current.draggable = false;
        setDragging(false);
      }}
      onDragOver={(e) => {
        if (!sameList(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        const at = half(e);
        if (at !== dropAt) setDropAt(at);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropAt(null);
      }}
      onDrop={(e) => {
        setDropAt(null);
        if (!drag || !sameList(e)) return;
        e.preventDefault();
        const from = Number(e.dataTransfer.getData(mime));
        let to = half(e) === "before" ? drag.index : drag.index + 1;
        if (from < to) to -= 1; // item diangkat dulu, posisi di bawahnya bergeser satu
        if (Number.isInteger(from) && from !== to) drag.onMove(from, to);
      }}
    >
      {dropAt && (
        <span
          aria-hidden
          className={cn("pointer-events-none absolute inset-x-1 h-0.5 rounded-full bg-accent", dropAt === "before" ? "-top-[5px]" : "-bottom-[5px]")}
        />
      )}
      <div className="flex items-center gap-1.5">
        {drag && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Seret untuk memindahkan"
            title="Seret untuk memindahkan"
            className="-ml-1.5 grid h-6 w-4 flex-none cursor-grab place-items-center text-muted hover:text-ink active:cursor-grabbing"
            onPointerDown={() => root.current && (root.current.draggable = true)}
            onPointerUp={() => root.current && (root.current.draggable = false)}
          >
            <GripVertical className="size-4" />
          </span>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="-ml-1 grid size-6 flex-none place-items-center rounded text-muted hover:bg-line/60 hover:text-ink"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Buka" : "Lipat"}
            title={collapsed ? "Buka" : "Lipat"}
          >
            <Chevron className="size-4" />
          </button>
        )}
        <span className="flex-1 font-display text-xs font-semibold" style={{ color: accent }}>{title}</span>
        <Button size="icon" variant="default" className="size-7" onClick={() => onMove(-1)} aria-label="Naik"><ArrowUp className="size-3.5" /></Button>
        <Button size="icon" variant="default" className="size-7" onClick={() => onMove(1)} aria-label="Turun"><ArrowDown className="size-3.5" /></Button>
        <Button size="icon" variant="danger" className="size-7" onClick={onRemove} aria-label="Hapus"><X className="size-3.5" /></Button>
      </div>
      {collapsed && summary !== undefined && (
        <button type="button" onClick={onToggle} title="Klik untuk membuka" className="mt-1 block w-full truncate text-left font-mono text-[12px] text-ink/80 hover:text-ink">
          {summary}
        </button>
      )}
      <div hidden={collapsed} className="space-y-1.5">
        {children}
      </div>
    </div>
  );
}

/**
 * Label kecil + isian di dalam ItemCard. Labelnya selalu terlihat (tidak hilang seperti
 * placeholder setelah isian diisi), jadi jelas isian ini untuk apa.
 */
export function ItemField({ label, hint, className, children }: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-0.5 block text-[11.5px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}
