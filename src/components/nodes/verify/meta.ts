import { ShieldCheck } from "lucide-react";
import type { NodeMeta } from "../types";

export const verifyMeta: NodeMeta<"verify"> = {
  type: "verify",
  title: "Verify",
  description: "Cek kondisi data",
  color: "#16a34a",
  icon: ShieldCheck,
  help: {
    what: "Mengecek kondisi atas data, misalnya nilai di layar sama dengan nilai di database atau di file.",
    tips: [
      "Tulis {{nama_variabel}} di sisi kiri atau kanan, atau isi nilai tetap.",
      "“Ambil angka saja” membuat Rp 1.250.000 dibaca sebagai 1250000.",
      "“Catat lalu lanjut”: run tetap berjalan walau ada kondisi yang gagal.",
    ],
  },
  defaults: () => ({ name: "Verify", combine: "all", onFail: "stop", conditions: [{ left: "", op: "eq", right: "", trim: true }] }),
  summary: (d) => {
    const n = d.conditions.filter((c) => c.left.trim()).length;
    return `${n} kondisi · ${d.combine === "any" ? "salah satu" : "semua"}${d.onFail === "continue" ? " · lanjut bila gagal" : ""}`;
  },
};
