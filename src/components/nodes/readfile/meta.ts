import { FileSearch } from "lucide-react";
import type { NodeMeta } from "../types";

export const readfileMeta: NodeMeta<"readfile"> = {
  type: "readfile",
  title: "Baca File",
  description: "Ambil nilai dari file",
  color: "#4f46e5",
  icon: FileSearch,
  help: {
    what: "Mengambil nilai dari file (CSV, XLSX, PDF, teks, JSON) lalu menyimpannya ke variabel.",
    tips: [
      "“+ Tambah format” mengubah nilai sebelum disimpan ke variabel (untuk daftar: setiap item), misalnya huruf besar/kecil, pemisah ribuan, atau tanggal jadi DDMMYYYY.",
      "Pasang setelah kartu yang menghasilkan file: Download, Generate, Database, atau Skenario “Klik & download”.",
      "Kolom bisa ditulis dengan nama (total), huruf (C), atau nomor (3).",
      "Nilai yang diambil muncul di tab Variabel setelah run.",
    ],
  },
  defaults: () => ({ name: "Baca File", source: "previous", path: "", header: true, sheet: "", extracts: [{ var: "jumlah_baris", mode: "rows" }] }),
  summary: (d) => `${d.source === "path" ? d.path || "?" : "file kartu sebelumnya"} → ${d.extracts.map((x) => `{{${x.var || "?"}}}`).join(" ")}`,
};
