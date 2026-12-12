import { listWorkflows, saveWorkflow, toPublic, newId } from "@/server/store";
import { body, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json(await listWorkflows()));

export const POST = handle(async (req: Request) => {
  const wf = await saveWorkflow(newId(), await body(req));
  return json(toPublic(wf), 201);
});
