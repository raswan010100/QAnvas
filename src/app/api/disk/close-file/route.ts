// Tutup file yang dibuka dari komputer (file di disk tidak dihapus).
import { body, handle, json } from "@/server/http";
import { closeDiskFile } from "@/server/store";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ id?: string }>(req);
  return json({ ok: await closeDiskFile(String(b.id ?? "")) });
});
