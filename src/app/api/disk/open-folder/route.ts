// Buka folder di komputer sebagai project: file *.qanvas.json di dalamnya jadi file alur (tersambung langsung).
import { body, handle, json } from "@/server/http";
import { openFolder } from "@/server/projects";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ path?: string }>(req);
  return json(await openFolder(b.path));
});
