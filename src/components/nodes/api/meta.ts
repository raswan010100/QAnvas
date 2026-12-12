import { Send } from "lucide-react";
import type { NodeMeta } from "../types";

export const apiMeta: NodeMeta<"api"> = {
  type: "api",
  title: "Hit API",
  description: "Kirim request HTTP",
  color: "#ca8a04",
  icon: Send,
  help: {
    what: "Mengirim request HTTP (GET, POST, PUT, …) ke API lalu menyimpan bagian respons ke variabel.",
    tips: [
      "{{variabel}} bisa dipakai di URL, header, dan body, misalnya token dari kartu sebelumnya.",
      "Simpan nilai JSON dengan path seperti data.id atau items[0].status, lalu cek di kartu Verify.",
      "Kalau status respons 400 ke atas, run berhenti (bisa dimatikan di bagian Respons).",
    ],
  },
  defaults: () => ({
    name: "Hit API", method: "GET", url: "", headers: [], bodyType: "none", body: "", form: [],
    authType: "none", username: "", password: "", token: "", timeoutSec: 30, failOnHttpError: true,
    saves: [{ var: "status_api", source: "status", path: "" }],
  }),
  summary: (d) => `${d.method} ${d.url || "tanpa URL"}`,
};
