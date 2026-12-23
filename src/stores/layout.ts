// Panel kiri (Explorer atau daftar kartu) dan kanan (properti) yang bisa diperkecil.
// Pilihannya diingat di browser, jadi tetap sama setelah halaman dimuat ulang.
import { create } from "zustand";

type Side = "left" | "right";
/** Isi panel kiri, dipilih lewat bilah ikon paling kiri (seperti VS Code). */
export type LeftView = "explorer" | "cards";
const KEY = "qanvas.layout";

interface LayoutState {
  leftOpen: boolean;
  rightOpen: boolean;
  leftView: LeftView;
  toggle: (side: Side) => void;
  /** tampilkan isi panel kiri tertentu (buka/tutup) */
  setLeft: (view: LeftView, open: boolean) => void;
}

function load(): Pick<LayoutState, "leftOpen" | "rightOpen" | "leftView"> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { leftOpen: saved.leftOpen !== false, rightOpen: saved.rightOpen !== false, leftView: saved.leftView === "cards" ? "cards" : "explorer" };
  } catch {
    return { leftOpen: true, rightOpen: true, leftView: "explorer" };
  }
}

export const useLayout = create<LayoutState>((set, get) => {
  const persist = () => {
    const { leftOpen, rightOpen, leftView } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ leftOpen, rightOpen, leftView }));
    } catch {
      /* penyimpanan browser tidak tersedia: pilihan hanya berlaku sampai halaman dimuat ulang */
    }
  };
  return {
    ...(typeof window === "undefined" ? { leftOpen: true, rightOpen: true, leftView: "explorer" as LeftView } : load()),
    toggle: (side) => {
      const key = side === "left" ? "leftOpen" : "rightOpen";
      set({ [key]: !get()[key] } as Partial<LayoutState>);
      persist();
    },
    setLeft: (leftView, leftOpen) => {
      set({ leftView, leftOpen });
      persist();
    },
  };
});

/** Lebar kolom panel (px) saat terbuka dan saat diperkecil. */
export const PANEL_WIDTH = { left: [200, 56], right: [340, 44] } as const;
/** Lebar bilah ikon paling kiri. */
export const ACTIVITY_WIDTH = 48;
/** Lebar panel kiri (di luar bilah ikon): Explorer tertutup penuh, daftar kartu tertutup jadi ikon saja. */
export const leftPanelWidth = (view: LeftView, open: boolean) => (view === "explorer" ? (open ? 264 : 0) : PANEL_WIDTH.left[open ? 0 : 1]);
