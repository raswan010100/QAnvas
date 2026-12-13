import { FileBarChart } from "lucide-react";
import type { NodeMeta } from "../types";

export const reportMeta: NodeMeta<"report"> = {
  type: "report",
  title: "Generate Report",
  description: "Report hasil run (HTML / PDF)",
  color: "#0f766e",
  icon: FileBarChart,
  help: {
    what: "Membuat report hasil run: ringkasan, status setiap kartu, detail kondisi Verify, dan screenshot Skenario, sebagai HTML dan/atau PDF.",
    tips: [
      "Kartu ini selalu dijalankan paling akhir, juga saat ada kartu yang gagal, jadi kegagalannya ikut tercatat. Boleh disambung di mana saja atau tidak disambung.",
      "Kartu yang tidak sempat dijalankan (karena run berhenti) ditandai “Tidak dijalankan”.",
      "Untuk screenshot di setiap langkah, ubah pilihan Screenshot di kartu Skenario menjadi “Setiap langkah”.",
      "File report ada di hasil run; link-nya muncul di log. HTML bisa dibuka di browser dan dibagikan sebagai satu file (gambar sudah di dalamnya).",
    ],
  },
  defaults: () => ({ name: "Generate Report", title: "", fileName: "report", html: true, pdf: true, logs: true, vars: false }),
  summary: (d) => `${[d.html && "HTML", d.pdf && "PDF"].filter(Boolean).join(" + ") || "belum pilih format"} · ${d.fileName || "report"}`,
};
