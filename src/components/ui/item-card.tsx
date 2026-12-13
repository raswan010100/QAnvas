import { ArrowDown, ArrowUp, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/**
 * Kartu kecil untuk item dalam daftar (langkah, kolom, query, kondisi, …)
 * dengan tombol naik / turun / hapus.
 */
export function ItemCard({ title, accent, onMove, onRemove, children }: {
  title: React.ReactNode;
  accent: string;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-2 space-y-1.5 rounded-xl border border-l-[3px] border-line bg-canvas p-2.5" style={{ borderLeftColor: accent }}>
      <div className="flex items-center gap-1.5">
        <span className="flex-1 font-display text-xs font-semibold" style={{ color: accent }}>{title}</span>
        <Button size="icon" variant="default" className="size-7" onClick={() => onMove(-1)} aria-label="Naik"><ArrowUp className="size-3.5" /></Button>
        <Button size="icon" variant="default" className="size-7" onClick={() => onMove(1)} aria-label="Turun"><ArrowDown className="size-3.5" /></Button>
        <Button size="icon" variant="danger" className="size-7" onClick={onRemove} aria-label="Hapus"><X className="size-3.5" /></Button>
      </div>
      {children}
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
