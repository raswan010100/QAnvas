"use client";
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { PANEL_WIDTH, useLayout } from "@/stores/layout";

/** Tombol untuk memperkecil / membuka panel kiri atau kanan. Disembunyikan di layar sempit (tata letak satu kolom). */
export function PanelToggle({ side, className }: { side: "left" | "right"; className?: string }) {
  const open = useLayout((s) => (side === "left" ? s.leftOpen : s.rightOpen));
  const toggle = useLayout((s) => s.toggle);
  const name = side === "left" ? "daftar kartu" : "panel properti";
  const Icon = side === "left" ? (open ? PanelLeftClose : PanelLeftOpen) : open ? PanelRightClose : PanelRightOpen;
  const label = `${open ? "Perkecil" : "Buka"} ${name}`;

  return (
    <button
      type="button"
      onClick={() => {
        toggle(side);
        // kanvas melebar/menyempit dari sisi kiri: geser pandangan supaya kartu tetap di tempatnya di layar
        if (side === "left") {
          const delta = PANEL_WIDTH.left[0] - PANEL_WIDTH.left[1];
          const { pan, setPan } = useEditor.getState();
          setPan({ x: pan.x + (open ? delta : -delta), y: pan.y });
        }
      }}
      title={label}
      aria-label={label}
      aria-expanded={open}
      className={cn("grid size-7 flex-none place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink max-[900px]:hidden", className)}
    >
      <Icon className="size-4" />
    </button>
  );
}
