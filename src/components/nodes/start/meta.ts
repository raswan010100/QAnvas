import { Play } from "lucide-react";
import type { NodeMeta } from "../types";
import { parseCaseIds } from "@/shared/testrail";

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
      "Isi “Case TestRail” (misal C4076) supaya hasil run alur ini dikirim ke TestRail. Koneksinya diatur lewat tombol TestRail di toolbar.",
    ],
  },
  defaults: () => ({ name: "Start" }),
  summary: (d) => {
    const cases = parseCaseIds(d.testrailCases).ids;
    return cases.length ? `Mulai workflow · TestRail ${cases.map((c) => `C${c}`).join(", ")}` : "Mulai workflow";
  },
};
