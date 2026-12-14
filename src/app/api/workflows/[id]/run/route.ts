import { getWorkflow } from "@/server/store";
import { startRun } from "@/server/engine/runner";
import { fail, handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request, { params }: IdParams) => {
  const wf = await getWorkflow((await params).id);
  if (!wf) return fail("Workflow tidak ditemukan", 404);
  // body opsional { startId }: jalankan dari kartu Start itu saja
  const body = (await req.json().catch(() => ({}))) as { startId?: unknown };
  const startId = typeof body.startId === "string" && body.startId ? body.startId : null;
  if (startId && !wf.nodes.some((n: { id: string; type: string }) => n.id === startId && n.type === "start")) return fail("Kartu Start tidak ditemukan", 400);
  const run = startRun(wf, { startId });
  return json({ runId: run.id }, 202);
});
