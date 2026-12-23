// Jelajah folder di komputer (untuk pemilih folder berbasis klik di browser).
import { fail, handle, json } from "@/server/http";
import { browseDirs } from "@/server/reports";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  try {
    const p = new URL(req.url).searchParams.get("path") ?? "";
    return json(await browseDirs(p));
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
});
