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
      "Atur kolom: setiap kolom punya jenis isi, misalnya teks / pola, urutan, atau data acak.",
      "Teks / pola: teks biasa yang boleh berisi {{ }}, misalnya L00003{{acak:13}}. {{urut}} dan {{acak:N}} berbeda di setiap baris; {{variabel}} sama di setiap baris.",
      "Data dari kartu sebelumnya: simpan hasil query ke variabel (“Seluruh tabel”), lalu pakai jenis kolom “Dari variabel” atau tombol “Petakan dari variabel”. Baris ke-1 file diisi baris ke-1 data, dan seterusnya.",
      "Di Teks / pola, {{variabel.kolom}} mengambil nilai variabel tabel di baris yang sama, misalnya TRF-{{nasabah.no_rekening}}, dan {{nama kolom}} mengambil kolom di atasnya.",
      "Format nilai: klik “+ Tambah format” di kolom, atau tulis di dalam {{ }} setelah |, misalnya {{nasabah.saldo|desimal:2|pad:14}} → 00000007500000.",
      "Isi Seed supaya data yang sama terulang di setiap run.",
      "Tekan “Pratinjau data” untuk melihat hasilnya sebelum run.",
    ],
  },
  defaults: () => ({
    name: "Generate File", format: "csv", fileName: "data-uji", mode: "columns", rows: 100, rowsMode: "fixed", rowsFrom: "", whenShort: "blank", seed: "", badPct: 0,
    csvDelimiter: ",", header: true, bom: false, sheetName: "Data", pdfTitle: "", manual: "", dest: "run", localPath: "",
    columns: [
      { name: "id", kind: "seq", start: 1, step: 1 },
      { name: "nama", kind: "fake", fake: "name" },
      { name: "email", kind: "fake", fake: "email" },
      { name: "kota", kind: "list", value: "Jakarta, Bandung, Surabaya" },
    ],
  }),
  summary: (d) =>
    `${d.format.toUpperCase()} · ${d.mode === "manual" ? "data manual" : `${d.rowsMode === "var" ? `baris ikut {{${d.rowsFrom || "?"}}}` : `${d.rows || 0} baris`} × ${d.columns.length} kolom`}` +
    (Number(d.badPct) ? ` · ${d.badPct}% negatif` : ""),
};
