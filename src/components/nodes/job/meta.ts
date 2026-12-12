import { Terminal } from "lucide-react";
import type { NodeMeta } from "../types";

export const jobMeta: NodeMeta<"job"> = {
  type: "job",
  title: "Hit Job",
  description: "Jalankan perintah via SSH",
  color: "#475569",
  icon: Terminal,
  help: {
    what: "Menjalankan perintah atau job di server lewat SSH, misalnya script batch, lalu mengecek apakah berhasil.",
    tips: [
      "Job dianggap berhasil kalau exit code sama dengan yang diharapkan (biasanya 0).",
      "Output job tampil langsung di log selama berjalan.",
      "Simpan output atau sebagian output (pakai regex) ke variabel untuk dicek di kartu Verify.",
    ],
  },
  defaults: () => ({
    name: "Hit Job", host: "", port: 22, username: "", authType: "password", password: "", keyPath: "~/.ssh/id_rsa",
    passphrase: "", command: "", cwd: "", timeoutSec: 300, expectExit: 0, saves: [],
  }),
  summary: (d) => `${d.username || "?"}@${d.host || "?"} · ${d.command.split("\n")[0] || "tanpa perintah"}`,
};
