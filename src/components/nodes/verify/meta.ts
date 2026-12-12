import { ShieldCheck } from "lucide-react";
import type { NodeMeta } from "../types";

export const verifyMeta: NodeMeta<"verify"> = {
  type: "verify",
  title: "Verify",
  description: "Cek kondisi data",
  color: "#16a34a",
  icon: ShieldCheck,
  defaults: () => ({ name: "Verify", combine: "all", onFail: "stop", conditions: [{ left: "", op: "eq", right: "", trim: true }] }),
  summary: (d) => {
    const n = d.conditions.filter((c) => c.left.trim()).length;
    return `${n} kondisi · ${d.combine === "any" ? "salah satu" : "semua"}${d.onFail === "continue" ? " · lanjut bila gagal" : ""}`;
  },
};
