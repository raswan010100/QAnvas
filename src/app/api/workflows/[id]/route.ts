import { getWorkflow, saveWorkflow, deleteWorkflow, toPublic, isSafeId } from "@/server/store";
import { body, fail, handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: IdParams) => {
  const wf = await getWorkflow((await params).id);
  return wf ? json(toPublic(wf)) : fail("Workflow tidak ditemukan", 404);
});

export const PUT = handle(async (req: Request, { params }: IdParams) => {
  const { id } = await params;
  if (!isSafeId(id)) return fail("ID tidak valid");
  return json(toPublic(await saveWorkflow(id, await body(req))));
});

export const DELETE = handle(async (_req: Request, { params }: IdParams) => {
  await deleteWorkflow((await params).id);
  return new Response(null, { status: 204 });
});
