import { Download } from "lucide-react";
import type { NodeMeta } from "../types";

export const downloadMeta: NodeMeta<"download"> = {
  type: "download",
  title: "Download File",
  description: "Ambil file dari server",
  color: "#0284c7",
  icon: Download,
  help: {
    what: "Mengambil satu file dari server lewat SFTP, FTP, FTPS, atau HTTP.",
    tips: [
      "Isi path lengkap file di server, misalnya /var/www/logs/app.log.",
      "File hasilnya bisa langsung dipakai kartu Baca File atau Upload berikutnya.",
    ],
  },
  defaults: () => ({
    name: "Download File", protocol: "sftp", host: "", port: 22, username: "", password: "",
    remoteFile: "", dest: "run", localPath: "",
  }),
  summary: (d) => `${d.protocol.toUpperCase()} ${d.protocol === "http" ? d.host || "?" : `${d.host || "?"}:${d.remoteFile || "?"}`}`,
};
