import { Upload } from "lucide-react";
import type { NodeMeta } from "../types";

export const uploadMeta: NodeMeta<"upload"> = {
  type: "upload",
  title: "Upload File",
  description: "Kirim file ke server",
  color: "#0e9f6e",
  icon: Upload,
  defaults: () => ({
    name: "Upload File", source: "local", fileId: "", fileName: "", fileUrl: "",
    protocol: "sftp", host: "", port: 22, username: "", password: "", remotePath: "/var/www/uploads/",
  }),
  summary: (d) => {
    const src = d.source === "local" ? d.fileName || "—" : d.source === "previous" ? "file kartu sebelumnya" : "dari URL";
    return `${src} → ${d.protocol.toUpperCase()} ${d.host || "?"}`;
  },
};
