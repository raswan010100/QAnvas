// Menyajikan file hasil run (screenshot, file download/generate) di /runs/<runId>/<file>.
import fs from "node:fs/promises";
import path from "node:path";
import { dirs, isSafeId } from "@/server/store";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".pdf": "application/pdf",
  ".csv": "text/csv; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".json": "application/json",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".html": "text/html; charset=utf-8",
};

export async function GET(_req: Request, { params }: { params: Promise<{ runId: string; file: string }> }) {
  const { runId, file } = await params;
  const name = decodeURIComponent(file);
  if (!isSafeId(runId) || name !== path.basename(name) || name.startsWith(".")) {
    return new Response("Tidak ditemukan", { status: 404 });
  }
  try {
    const data = await fs.readFile(path.join(dirs.runs, runId, name));
    const ext = path.extname(name).toLowerCase();
    const inline = [".png", ".jpg", ".jpeg", ".pdf", ".txt", ".json", ".html"].includes(ext);
    const headers: Record<string, string> = {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    };
    // report HTML: tanpa script, hanya gambar tertanam dan CSS di dalam file
    if (ext === ".html") headers["Content-Security-Policy"] = "default-src 'none'; img-src data:; style-src 'unsafe-inline'";
    return new Response(new Uint8Array(data), { headers });
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
}
