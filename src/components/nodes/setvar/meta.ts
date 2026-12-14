import { Variable } from "lucide-react";
import type { NodeMeta } from "../types";

export const setvarMeta: NodeMeta<"setvar"> = {
  type: "setvar",
  title: "Set Variabel",
  description: "Buat / ubah variabel",
  color: "#7c3aed",
  icon: Variable,
  help: {
    what: "Membuat atau mengubah variabel di titik ini dalam alur, misalnya nomor referensi acak, nama file, atau nilai dari kartu sebelumnya yang diformat ulang.",
    tips: [
      "Nilai boleh berisi teks, {{variabel}}, format, dan pembuat nilai, misal TRF_{{hari_ini|tanggal:YYYYMMDD}}_{{acak:6}} atau L00003{{acak:13}}.",
      "Pembuat nilai seperti {{acak:13}} dibuat sekali di sini, jadi nilainya sama di semua kartu sesudahnya.",
      "Kalau isinya hanya satu {{variabel}}, nilai aslinya dipakai (daftar/tabel tetap utuh).",
      "Nilai yang dibuat bisa dipakai kartu sesudahnya dengan {{nama}}; nama yang sama menimpa nilai sebelumnya, termasuk variabel workflow.",
      "Nilai yang sama untuk semua kartu (folder, host, kode) lebih cocok di menu Variabel di toolbar.",
    ],
  },
  defaults: () => ({ name: "Set Variabel", items: [{ var: "", value: "" }] }),
  summary: (d) => (d.items.length ? d.items.map((x) => x.var || "?").join(", ") : "belum ada variabel"),
};
