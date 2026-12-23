import { listWorkflows, saveWorkflow, toPublic, newId } from "@/server/store";
import { resolveProject } from "@/server/projects";
import { body, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json(await listWorkflows()));

export const POST = handle(async (req: Request) => {
  const input = await body<Record<string, unknown>>(req);
  // workflow baru masuk ke project yang dipilih (kosong = Default; tidak dikenal = 404)
  const project = await resolveProject(input.project as string | undefined);
  const wf = await saveWorkflow(newId(), { ...input, project });
  return json(toPublic(wf), 201);
});
