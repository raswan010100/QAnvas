import { getWorkflow } from "@/server/store";
import { startRun } from "@/server/engine/runner";
import { fail, handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (_req: Request, { params }: IdParams) => {
  const wf = await getWorkflow((await params).id);
  if (!wf) return fail("Workflow tidak ditemukan", 404);
  const run = startRun(wf);
  return json({ runId: run.id }, 202);
});
