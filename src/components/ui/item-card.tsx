import { ArrowDown, ArrowUp, X } from "lucide-react";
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

/** Teks kecil di atas isian dalam ItemCard. */
export function ItemLabel({ children }: { children: React.ReactNode }) {
  return <span className="block pt-0.5 text-[11.5px] text-muted">{children}</span>;
}
