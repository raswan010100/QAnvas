import { Play } from "lucide-react";
import type { NodeMeta } from "../types";

export const startMeta: NodeMeta<"start"> = {
  type: "start",
  title: "Start",
  description: "Titik awal",
  color: "#7c3aed",
  icon: Play,
  defaults: () => ({ name: "Start" }),
  summary: () => "Mulai workflow",
};
