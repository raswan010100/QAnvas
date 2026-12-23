// Hentikan run yang sedang berjalan (tombol stop di kartu Start).
import { stopRun } from "@/server/engine/runner";
import { handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (_req: Request, { params }: IdParams) => {
  const stopped = await stopRun((await params).id);
  return json({ stopped });
});
