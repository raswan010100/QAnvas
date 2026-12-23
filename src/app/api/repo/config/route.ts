// Pengaturan repo bersama (GitLab / GitHub) di satu tingkat: project, folder, atau file (?project=<scope>).
// Tingkat yang tidak mengatur sendiri ikut induknya. Token tidak pernah dikirim ke browser.
import { body, handle, json } from "@/server/http";
import { publicSettings, readSettings, saveSettings } from "@/server/repo/sync";
import { parseScope, scopeOf, tokenSources } from "@/server/projects";

export const dynamic = "force-dynamic";

const projectParam = (req: Request) => new URL(req.url).searchParams.get("project") ?? "";

export const GET = handle(async (req: Request) => {
  const n = await parseScope(projectParam(req));
  // tingkat lain yang punya token di server yang sama bisa dipinjam tokennya (lihat resolveToken)
  return json({ ...publicSettings(await readSettings(n)), tokenSources: await tokenSources(scopeOf(n)) });
});

export const PUT = handle(async (req: Request) => json(publicSettings(await saveSettings(projectParam(req), await body(req)))));
