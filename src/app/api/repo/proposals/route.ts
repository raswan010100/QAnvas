// Merge Request terbuka (dari siapa pun) yang mengubah skenario resmi.
import { fail, handle, json } from "@/server/http";
import { repoProposals } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  try {
    return json(await repoProposals(new URL(req.url).searchParams.get("project") ?? ""));
  } catch (e) {
    const err = e as Error & { status?: number };
    return fail(err.message, err.status && err.status >= 400 ? err.status : 502);
  }
});
