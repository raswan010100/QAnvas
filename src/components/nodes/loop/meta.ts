import { Repeat } from "lucide-react";
import { LOOP_DEFAULT_H, LOOP_DEFAULT_W } from "@/shared/loop";
import type { NodeMeta } from "../types";

const src = (s: string) => String(s || "").replace(/[{}]/g, "").trim();

export const loopMeta: NodeMeta<"loop"> = {
  type: "loop",
  title: "Ulangi",
  description: "Kotak: ulangi kartu di dalamnya",
  color: "#0e7490",
  icon: Repeat,
  help: {
    what: "Bingkai di kanvas. Kartu yang diletakkan di dalam bingkai dijalankan berulang: untuk setiap baris tabel / item daftar, sebanyak N kali, atau sampai berhasil.",
    tips: [
      "Seret kartu ke dalam bingkai untuk mengulanginya; seret keluar untuk mengeluarkannya. Menggeser judul bingkai ikut membawa isinya, tarik sudut kanan bawah untuk mengubah ukuran.",
      "Setiap baris: pilih variabel tabel / daftar (misal hasil Baca File {{users}}). Di dalam kotak pakai {{baris.username}}, {{baris.password}}, dan seterusnya (nama kolom tidak peka huruf besar/kecil).",
      "Di setiap putaran tersedia {{putaran}} (1, 2, 3, …) dan {{jumlah_putaran}}.",
      "Sampai berhasil: cocok untuk menunggu hasil Hit Job / file di SFTP — taruh kartu Verify di dalam kotak; kotak berhenti begitu semua kartunya lulus.",
      "Sambungkan kartu sebelumnya ke kotak (atau ke kartu pertama di dalamnya), lalu kotak ke kartu sesudahnya. Kartu Start dan Generate Report tidak ikut diulang.",
    ],
  },
  defaults: () => ({
    name: "Ulangi",
    mode: "rows",
    source: "",
    rowVar: "baris",
    count: 3,
    maxTries: 5,
    delaySec: "",
    onFail: "continue",
    freshBrowser: false,
    width: LOOP_DEFAULT_W,
    height: LOOP_DEFAULT_H,
  }),
  summary: (d) =>
    d.mode === "rows"
      ? src(d.source)
        ? `setiap baris {{${src(d.source)}}} → {{${d.rowVar || "baris"}}}`
        : "setiap baris (pilih variabel)"
      : d.mode === "count"
        ? `${d.count || "?"} kali`
        : `sampai berhasil, maks ${d.maxTries || "?"} kali${d.delaySec ? ` · jeda ${d.delaySec} dtk` : ""}`,
};
