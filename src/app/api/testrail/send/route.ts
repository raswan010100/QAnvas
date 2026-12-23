// Kirim (ulang) hasil sebuah run QAnvas yang sudah selesai ke TestRail.
import { body, fail, handle, json } from "@/server/http";
import { resendRun } from "@/server/testrail/service";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body<{ run?: string }>(req);
  try {
    return json(await resendRun(String(b.run ?? "")));
  } catch (e) {
    const status = (e as { status?: number }).status;
    return fail(e instanceof Error ? e.message : String(e), status === 400 || status === 404 ? status : 502);
  }
});
