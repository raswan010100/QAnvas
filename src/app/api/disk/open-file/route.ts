// Buka satu file alur dari komputer; tampil di area di luar project dan tetap tersambung ke file aslinya.
import { body, handle, json } from "@/server/http";
import { openDiskFile } from "@/server/store";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ path?: string }>(req);
  return json(await openDiskFile(b.path));
});
