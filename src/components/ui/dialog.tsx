"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Dialog modal berbasis <dialog> bawaan browser. Tutup lewat tombol ×, Esc, atau klik di luar jendela. */
export function Dialog({ open, onClose, title, children, footer, wide = false }: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** jendela lebar, untuk isi dua kolom */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // klik di area gelap di luar jendela (target = <dialog> itu sendiri, bukan isinya) menutup jendela;
      // hanya kalau tombol mouse juga ditekan di luar, supaya memilih teks lalu melepas di luar tidak menutupnya
      onMouseDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedOutside.current) onClose();
        pressedOutside.current = false;
      }}
      className={`m-auto ${wide ? "w-[min(1040px,calc(100%-32px))]" : "w-[min(680px,calc(100%-32px))]"} rounded-xl border border-line bg-panel p-0 text-ink backdrop:bg-black/50`}
    >
      <div className="flex max-h-[85vh] flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <strong className="min-w-0 flex-1 font-display text-base">{title}</strong>
          <button
            type="button"
            onClick={onClose}
            className="-m-1 grid size-8 flex-none place-items-center rounded-lg text-muted hover:bg-line/60 hover:text-ink"
            aria-label="Tutup"
            title="Tutup (Esc)"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
        {footer && <div className="flex justify-end gap-2">{footer}</div>}
      </div>
    </dialog>
  );
}
