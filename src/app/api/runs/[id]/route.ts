import { getRun } from "@/server/engine/runner";
import { isSafeId } from "@/server/store";
import { fail, handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: IdParams) => {
  const { id } = await params;
  const run = isSafeId(id) ? await getRun(id) : null;
  return run ? json(run) : fail("Run tidak ditemukan", 404);
});
