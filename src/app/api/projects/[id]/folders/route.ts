// Folder (subproject) di dalam project: buat, ganti nama/pindah, hapus (hanya yang kosong).
import { body, handle, json, type IdParams } from "@/server/http";
import { createFolder, deleteFolder, renameFolder, resolveProject } from "@/server/projects";

export const dynamic = "force-dynamic";

const pid = async (params: IdParams["params"]) => resolveProject((await params).id);

export const POST = handle(async (req: Request, { params }: IdParams) => {
  const b = await body<{ path?: string }>(req);
  return json({ path: await createFolder(await pid(params), b.path) }, 201);
});

export const PATCH = handle(async (req: Request, { params }: IdParams) => {
  const b = await body<{ from?: string; to?: string }>(req);
  return json({ path: await renameFolder(await pid(params), b.from, b.to) });
});

export const DELETE = handle(async (req: Request, { params }: IdParams) => {
  await deleteFolder(await pid(params), new URL(req.url).searchParams.get("path") ?? "");
  return new Response(null, { status: 204 });
});
