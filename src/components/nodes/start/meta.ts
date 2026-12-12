import { Play } from "lucide-react";
import type { NodeMeta } from "../types";

export const startMeta: NodeMeta<"start"> = {
  type: "start",
  title: "Start",
  description: "Titik awal",
  color: "#7c3aed",
  icon: Play,
  help: {
    what: "Titik awal run. Setiap workflow mulai dari kartu ini, lalu mengikuti kabel ke kartu berikutnya.",
    tips: [
      "Hanya kartu yang tersambung (langsung atau lewat kartu lain) ke Start yang ikut dijalankan.",
      "Satu workflow cukup punya satu kartu Start.",
    ],
  },
  defaults: () => ({ name: "Start" }),
  summary: () => "Mulai workflow",
};
