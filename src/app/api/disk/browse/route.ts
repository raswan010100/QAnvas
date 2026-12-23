// Jelajah komputer untuk "Buka folder…" / "Buka file…" di mode browser (aplikasi desktop memakai dialog bawaan).
// GET ?path=…&files=1 → subfolder (+ file alur); POST { path, name } → buat folder baru di dalam path.
import fs from "node:fs/promises";
import path from "node:path";
import { body, fail, handle, json } from "@/server/http";
import { browseDirs } from "@/server/reports";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  try {
    const r = await browseDirs(q.get("path") ?? "");
    if (!q.get("files")) return json({ ...r, files: [] });
    const entries = await fs.readdir(r.path, { withFileTypes: true });
    // semua file (selain yang tersembunyi) supaya terlihat; yang bisa dibuka hanya *.qanvas.json
    const files = entries
      .filter((e) => e.isFile() && !e.name.startsWith("."))
      .map((e) => ({ name: e.name, path: path.join(r.path, e.name) }))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 1000);
    return json({ ...r, files });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
});

export const POST = handle(async (req: Request) => {
  const b = await body<{ path?: string; name?: string }>(req);
  const name = String(b.name ?? "").trim();
  if (!name || name === "." || name === ".." || /[\\/:*?"<>|\x00-\x1f]/.test(name)) return fail("Nama folder tidak bisa dipakai");
  const dir = path.join(path.resolve(String(b.path ?? "")), name);
  try {
    await fs.mkdir(dir);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return fail(code === "EEXIST" ? `Folder “${name}” sudah ada` : `Folder tidak bisa dibuat (${code || e})`, code === "EEXIST" ? 409 : 400);
  }
  return json({ path: dir });
});
