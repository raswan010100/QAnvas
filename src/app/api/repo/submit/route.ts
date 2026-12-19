// Ajukan perubahan workflow ke repo: branch baru + Merge Request ke branch resmi.
import { body, fail, handle, json } from "@/server/http";
import { repoSubmit } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ id?: string; title?: string; note?: string }>(req);
  if (!b.id) return fail("Parameter id wajib");
  try {
    return json(await repoSubmit({ id: b.id, title: b.title, note: b.note }));
  } catch (e) {
    const err = e as Error & { status?: number };
    return fail(err.message, err.status && err.status >= 400 ? err.status : 502);
  }
});
