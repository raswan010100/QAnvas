import { Database } from "lucide-react";
import { DB_TYPES } from "@/shared/constants";
import type { NodeMeta } from "../types";

export const databaseMeta: NodeMeta<"database"> = {
  type: "database",
  title: "Database",
  description: "Query & cek data",
  color: "#0d9488",
  icon: Database,
  defaults: () => ({
    name: "Database", dbType: "mysql", host: "localhost", port: 3306, database: "", username: "", password: "",
    ssl: false, file: "", readOnly: true, saveAs: "none", fileName: "hasil-query", dest: "run", localPath: "",
    queries: [{ sql: "SELECT COUNT(*) AS total FROM users", check: "none", column: "", expect: "" }],
  }),
  summary: (d) => {
    const n = d.queries.filter((q) => q.sql.trim()).length;
    const target = d.dbType === "sqlite" ? d.file || "?" : d.database || d.host || "?";
    return `${DB_TYPES[d.dbType]} · ${target} · ${n} query${d.readOnly ? " · baca" : ""}`;
  },
};
