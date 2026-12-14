import { Play } from "lucide-react";
import type { NodeMeta } from "../types";

export const startMeta: NodeMeta<"start"> = {
  type: "start",
  title: "Start",
  description: "Titik awal",
  color: "#7c3aed",
  icon: Play,
  help: {
    what: "Titik awal run. Tekan ▶ di kartu ini untuk menjalankan semua kartu yang tersambung dengannya.",
    tips: [
      "Hanya kartu yang tersambung (langsung atau lewat kartu lain) ke Start ini yang ikut dijalankan.",
      "Boleh ada beberapa kartu Start untuk beberapa alur dalam satu workflow, misalnya “Start login” dan “Start transfer”. Beri nama berbeda supaya mudah dikenali.",
      "Variabel workflow dan profil yang dipilih di toolbar berlaku untuk semua kartu Start.",
    ],
  },
  defaults: () => ({ name: "Start" }),
  summary: () => "Mulai workflow",
};
