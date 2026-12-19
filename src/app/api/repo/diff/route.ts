// Perbedaan workflow lokal dengan versi resmi, dalam bahasa biasa.
import { fail, handle, json } from "@/server/http";
import { repoDiff } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Parameter id wajib");
  try {
    return json(await repoDiff(id));
  } catch (e) {
    const err = e as Error & { status?: number };
    return fail(err.message, err.status && err.status >= 400 ? err.status : 502);
  }
});
