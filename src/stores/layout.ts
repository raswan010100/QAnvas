// Panel kiri (daftar kartu) dan kanan (properti) yang bisa diperkecil.
// Pilihannya diingat di browser, jadi tetap sama setelah halaman dimuat ulang.
import { create } from "zustand";

type Side = "left" | "right";
const KEY = "qanvas.layout";

interface LayoutState {
  leftOpen: boolean;
  rightOpen: boolean;
  toggle: (side: Side) => void;
}

function load(): Pick<LayoutState, "leftOpen" | "rightOpen"> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { leftOpen: saved.leftOpen !== false, rightOpen: saved.rightOpen !== false };
  } catch {
    return { leftOpen: true, rightOpen: true };
  }
}

export const useLayout = create<LayoutState>((set, get) => ({
  ...(typeof window === "undefined" ? { leftOpen: true, rightOpen: true } : load()),
  toggle: (side) => {
    const key = side === "left" ? "leftOpen" : "rightOpen";
    set({ [key]: !get()[key] } as Partial<LayoutState>);
    const { leftOpen, rightOpen } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ leftOpen, rightOpen }));
    } catch {
      /* penyimpanan browser tidak tersedia: pilihan hanya berlaku sampai halaman dimuat ulang */
    }
  },
}));

/** Lebar kolom panel (px) saat terbuka dan saat diperkecil. */
export const PANEL_WIDTH = { left: [200, 56], right: [340, 44] } as const;
