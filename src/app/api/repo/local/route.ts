// Versi skenario workflow ini menurut catatan lokal (tanpa menghubungi GitLab): untuk penanda di toolbar.
import { fail, handle, json } from "@/server/http";
import { getWorkflow } from "@/server/store";
import { isConfigured, readSettings, runVersion } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Parameter id wajib");
  const wf = await getWorkflow(id);
  if (!wf) return fail("Workflow tidak ditemukan", 404);
  return json({ configured: isConfigured(await readSettings()), ...runVersion(wf) });
});
