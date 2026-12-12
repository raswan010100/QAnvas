// Menerima file dari kartu "Upload File" (sumber: komputer) dan menyimpannya di data/uploads.
import fs from "node:fs/promises";
import path from "node:path";
import { dirs, newId, ready } from "@/server/store";
import { fail, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

const MAX_MB = Number(process.env.MAX_UPLOAD_MB) || 500;

export const POST = handle(async (req: Request) => {
  await ready();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail('Field "file" wajib diisi');
  if (file.size > MAX_MB * 1024 * 1024) return fail(`File lebih dari ${MAX_MB} MB`, 413);
  const fileId = newId();
  await fs.writeFile(path.join(dirs.uploads, fileId), Buffer.from(await file.arrayBuffer()));
  return json({ fileId, fileName: file.name, size: file.size }, 201);
});
