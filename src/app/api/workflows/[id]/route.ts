import { getWorkflow, saveWorkflow, deleteWorkflow, toPublic, isSafeId, patchWorkflow, projectOf } from "@/server/store";
import { forgetFileSettings } from "@/server/projects";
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

// dari Explorer: ganti nama dan/atau pindah folder (di project yang sama)
export const PATCH = handle(async (req: Request, { params }: IdParams) => {
  const b = await body<{ name?: string; folder?: string }>(req);
  const wf = await patchWorkflow((await params).id, { name: b.name, folder: b.folder });
  return wf ? json(toPublic(wf)) : fail("Workflow tidak ditemukan", 404);
});

export const DELETE = handle(async (_req: Request, { params }: IdParams) => {
  const { id } = await params;
  const wf = await getWorkflow(id);
  await deleteWorkflow(id);
  // pengaturan khusus file ini (repo / TestRail / report) ikut dihapus
  if (wf) await forgetFileSettings(projectOf(wf), id).catch(() => {});
  return new Response(null, { status: 204 });
});
