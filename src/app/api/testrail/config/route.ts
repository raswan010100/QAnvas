// Pengaturan koneksi TestRail di satu tingkat: project, folder, atau file (?project=<scope>).
// Tingkat yang tidak mengatur sendiri ikut induknya. API key tidak pernah dikirim ke browser.
import { body, handle, json } from "@/server/http";
import { publicTestRail, readTestRail, saveTestRail } from "@/server/testrail/service";
import { parseScope, scopeOf, testRailKeySources } from "@/server/projects";

export const dynamic = "force-dynamic";

const projectParam = (req: Request) => new URL(req.url).searchParams.get("project") ?? "";

export const GET = handle(async (req: Request) => {
  const n = await parseScope(projectParam(req));
  return json({ ...publicTestRail(await readTestRail(n)), keySources: await testRailKeySources(scopeOf(n)) });
});

export const PUT = handle(async (req: Request) => json(publicTestRail(await saveTestRail(projectParam(req), await body(req)))));
