// Menyajikan file report sebuah run dari folder tujuan (atau folder run sebagai cadangan).
import fs from "node:fs/promises";
import path from "node:path";
import { reportFilePath } from "@/server/reports";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".pdf": "application/pdf",
  ".csv": "text/csv; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".json": "application/json",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".html": "text/html; charset=utf-8",
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const file = await reportFilePath(id, decodeURIComponent(name));
  if (!file) return new Response("Tidak ditemukan", { status: 404 });
  try {
    const data = await fs.readFile(file);
    const ext = path.extname(file).toLowerCase();
    const inline = [".png", ".jpg", ".jpeg", ".pdf", ".txt", ".json", ".html"].includes(ext);
    const headers: Record<string, string> = {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`,
    };
    // report HTML: tanpa script, hanya gambar tertanam dan CSS di dalam file
    if (ext === ".html") headers["Content-Security-Policy"] = "default-src 'none'; img-src data:; style-src 'unsafe-inline'";
    return new Response(new Uint8Array(data), { headers });
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
}
