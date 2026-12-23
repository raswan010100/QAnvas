// Isi satu skenario di Merge Request dan di branch resmi, untuk tampilan perbedaan.
import { fail, handle, json } from "@/server/http";
import { repoProposalFile } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const iid = Number(q.get("iid"));
  const path = q.get("path");
  if (!iid || !path) return fail("Parameter iid dan path wajib");
  try {
    return json(await repoProposalFile({ iid, path, project: q.get("project") ?? "" }));
  } catch (e) {
    const err = e as Error & { status?: number };
    return fail(err.message, err.status && err.status >= 400 ? err.status : 502);
  }
});
