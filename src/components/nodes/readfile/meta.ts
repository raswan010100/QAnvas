import { FileSearch } from "lucide-react";
import type { NodeMeta } from "../types";

export const readfileMeta: NodeMeta<"readfile"> = {
  type: "readfile",
  title: "Baca File",
  description: "Ambil nilai dari file",
  color: "#4f46e5",
  icon: FileSearch,
  defaults: () => ({ name: "Baca File", source: "previous", path: "", header: true, sheet: "", extracts: [{ var: "jumlah_baris", mode: "rows" }] }),
  summary: (d) => `${d.source === "path" ? d.path || "?" : "file kartu sebelumnya"} → ${d.extracts.map((x) => `{{${x.var || "?"}}}`).join(" ")}`,
};
