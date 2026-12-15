"use client";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { isCollapsed } from "./list";

/** Tombol "Lipat semua" / "Buka semua" di judul daftar (tampil kalau itemnya lebih dari satu). */
export function CollapseAll({ items, onChange }: { items: unknown[]; onChange: (collapsed: boolean) => void }) {
  if (items.length < 2) return null;
  const allCollapsed = items.every(isCollapsed);
  const Icon = allCollapsed ? ChevronsUpDown : ChevronsDownUp;
  return (
    <button
      type="button"
      onClick={() => onChange(!allCollapsed)}
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-muted hover:bg-line/60 hover:text-ink"
    >
      <Icon className="size-3.5" />
      {allCollapsed ? "Buka semua" : "Lipat semua"}
    </button>
  );
}
