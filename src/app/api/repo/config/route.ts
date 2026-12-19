// Pengaturan repo bersama (GitLab). Token tidak pernah dikirim ke browser.
import { body, fail, handle, json } from "@/server/http";
import { publicSettings, readSettings, saveSettings } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json(publicSettings(await readSettings())));

export const PUT = handle(async (req: Request) => {
  try {
    return json(publicSettings(await saveSettings(await body(req))));
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
});
