import { MousePointerClick } from "lucide-react";
import type { NodeMeta } from "../types";

export const scenarioMeta: NodeMeta<"scenario"> = {
  type: "scenario",
  title: "Skenario",
  description: "URL + langkah XPath",
  color: "#e46a0c",
  icon: MousePointerClick,
  help: {
    what: "Membuka halaman web lalu menjalankan langkah demi langkah memakai XPath (dengan Playwright).",
    tips: [
      "Cara mendapatkan XPath: di Chrome klik kanan elemen → Inspect → klik kanan baris yang tersorot → Copy → Copy XPath.",
      "“Ambil nilai” menyimpan teks atau angka dari halaman ke variabel.",
      "“Klik & download” menangkap file dari tombol export di aplikasi web.",
    ],
  },
  defaults: () => ({ name: "Skenario", url: "", steps: [{ action: "click", xpath: "", value: "" }] }),
  summary: (d) => `${d.url || "tanpa URL"} · ${d.steps.length} langkah`,
};
