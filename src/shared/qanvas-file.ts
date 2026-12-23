// Satu-satunya format file alur QAnvas: <nama>.qanvas.json — untuk Export, Import, Buka file / folder,
// file di folder komputer, file di repo GitLab/GitHub, dan penyimpanan internal aplikasi.
// Isinya JSON dengan penanda app: "QAnvas" dan daftar kartu (nodes).

export const QANVAS_EXT = ".qanvas.json";

/** Nama file berakhiran .qanvas.json (bukan hanya ".qanvas.json"). */
export const isQanvasFileName = (name: string) => {
  const n = String(name || "").trim().toLowerCase();
  return n.endsWith(QANVAS_EXT) && n.length > QANVAS_EXT.length;
};

/** Pesan untuk file yang bukan .qanvas.json. */
export function notQanvasFileMessage(name: string) {
  const base = String(name || "").split(/[\\/]/).pop() || "ini";
  const hint = base.toLowerCase().endsWith(".json")
    ? ` Kalau ini file hasil Export QAnvas versi lama, ganti namanya menjadi “${base.replace(/\.json$/i, "")}${QANVAS_EXT}” lalu coba lagi.`
    : "";
  return `File “${base}” tidak bisa dibuka: QAnvas hanya menerima file berformat ${QANVAS_EXT}.${hint}`;
}

/** Isi file berupa alur QAnvas? (JSON dengan app "QAnvas" dan daftar nodes) */
export const isQanvasDocument = (doc: unknown): boolean =>
  !!doc && typeof doc === "object" && (doc as { app?: unknown }).app === "QAnvas" && Array.isArray((doc as { nodes?: unknown }).nodes);

/** Pesan untuk file .qanvas.json yang isinya bukan alur QAnvas. */
export function notQanvasContentMessage(name: string, why?: string) {
  const base = String(name || "").split(/[\\/]/).pop() || "ini";
  return `File “${base}” tidak bisa dibuka: isinya bukan alur QAnvas yang valid${why ? ` (${why})` : ""}.`;
}
