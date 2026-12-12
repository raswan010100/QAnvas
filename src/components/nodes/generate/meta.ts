import { FileSpreadsheet } from "lucide-react";
import type { NodeMeta } from "../types";

export const generateMeta: NodeMeta<"generate"> = {
  type: "generate",
  title: "Generate File",
  description: "Buat CSV / XLSX / PDF",
  color: "#c026d3",
  icon: FileSpreadsheet,
  help: {
    what: "Membuat file data uji berformat CSV, XLSX, atau PDF.",
    tips: [
      "Atur kolom: setiap kolom punya jenis isi, misalnya urutan, pola, atau data acak.",
      "Pola menggabungkan teks tetap dengan token, misalnya L00003{acak:13}.",
      "Isi Seed supaya data yang sama terulang di setiap run.",
      "Tekan “Pratinjau data” untuk melihat hasilnya sebelum run.",
    ],
  },
  defaults: () => ({
    name: "Generate File", format: "csv", fileName: "data-uji", mode: "columns", rows: 100, seed: "", badPct: 0,
    csvDelimiter: ",", header: true, bom: false, sheetName: "Data", pdfTitle: "", manual: "", dest: "run", localPath: "",
    columns: [
      { name: "id", kind: "seq", start: 1, step: 1 },
      { name: "nama", kind: "fake", fake: "name" },
      { name: "email", kind: "fake", fake: "email" },
      { name: "kota", kind: "list", value: "Jakarta, Bandung, Surabaya" },
    ],
  }),
  summary: (d) =>
    `${d.format.toUpperCase()} · ${d.mode === "manual" ? "data manual" : `${d.rows || 0} baris × ${d.columns.length} kolom`}` +
    (Number(d.badPct) ? ` · ${d.badPct}% negatif` : ""),
};
