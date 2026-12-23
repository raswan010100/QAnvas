// Ganti nama atau hapus project (hanya project yang sudah kosong).
import { body, handle, json, type IdParams } from "@/server/http";
import { deleteProject, renameProject } from "@/server/projects";

export const dynamic = "force-dynamic";

export const PUT = handle(async (req: Request, { params }: IdParams) => {
  const b = await body<{ name?: string }>(req);
  return json(await renameProject((await params).id, b.name));
});

export const DELETE = handle(async (_req: Request, { params }: IdParams) => {
  await deleteProject((await params).id);
  return new Response(null, { status: 204 });
});
