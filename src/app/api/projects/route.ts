// Daftar project dan membuat project baru (satu project = satu koneksi repo sendiri).
import { body, handle, json } from "@/server/http";
import { createProject, listProjects } from "@/server/projects";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json(await listProjects()));

export const POST = handle(async (req: Request) => {
  const b = await body<{ name?: string }>(req);
  return json(await createProject(b.name), 201);
});
