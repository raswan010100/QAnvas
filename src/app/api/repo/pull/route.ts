// Ambil versi resmi dari repo ke laptop ini.
import { body, fail, handle, json } from "@/server/http";
import { repoPull } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ id?: string; path?: string; project?: string; force?: boolean; keepCopy?: boolean }>(req);
  if (!b.id && !b.path) return fail("Isi id workflow atau path file");
  try {
    return json(await repoPull({ id: b.id, path: b.path, project: b.project, force: !!b.force, keepCopy: !!b.keepCopy }));
  } catch (e) {
    const err = e as Error & { status?: number };
    return fail(err.message, err.status && err.status >= 400 ? err.status : 502);
  }
});
