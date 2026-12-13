"use client";
import { useEffect, useRef } from "react";

/** Dialog modal berbasis <dialog> bawaan browser. */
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
      className={`m-auto ${wide ? "w-[min(1040px,calc(100%-32px))]" : "w-[min(680px,calc(100%-32px))]"} rounded-xl border border-line bg-panel p-0 text-ink backdrop:bg-black/50`}
    >
      <div className="flex max-h-[85vh] flex-col gap-3 p-4">
        <strong className="font-display text-base">{title}</strong>
        {children}
        {footer && <div className="flex justify-end gap-2">{footer}</div>}
      </div>
    </dialog>
  );
}
