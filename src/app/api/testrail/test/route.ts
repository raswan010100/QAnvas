// Tes koneksi TestRail dengan isian form (sebelum disimpan): akun, daftar project & suite, Test Run yang dipilih.
import { body, fail, handle, json } from "@/server/http";
import { testTestRail } from "@/server/testrail/service";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  try {
    return json(await testTestRail(new URL(req.url).searchParams.get("project") ?? "", await body(req)));
  } catch (e) {
    const status = (e as { status?: number }).status;
    return fail(e instanceof Error ? e.message : String(e), status === 400 || status === 404 ? status : 502);
  }
});
