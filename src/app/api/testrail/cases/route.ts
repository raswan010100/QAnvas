// Judul test case TestRail untuk kolom "Case TestRail" di kartu Start (?ids=C4076,C4077).
import { fail, handle, json } from "@/server/http";
import { lookupCases } from "@/server/testrail/service";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  try {
    return json(await lookupCases(q.get("project") ?? "", q.get("ids") ?? ""));
  } catch (e) {
    const status = (e as { status?: number }).status;
    return fail(e instanceof Error ? e.message : String(e), status === 400 || status === 404 ? status : 502);
  }
});
