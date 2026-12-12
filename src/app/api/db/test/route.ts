// Tes koneksi kartu "Database".
import { connect } from "@/server/engine/db";
import { getWorkflow, MASK } from "@/server/store";
import { body, fail, json } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { workflowId, nodeId, data = {} } = await body<{ workflowId?: string; nodeId?: string; data?: Record<string, unknown> }>(req);
  const d = { ...data };
  // browser hanya menerima ********; pakai password yang tersimpan
  if (d.password === MASK && workflowId) {
    const wf = await getWorkflow(workflowId);
    d.password = wf?.nodes.find((n: { id: string }) => n.id === nodeId)?.data?.password || "";
  }
  const t0 = Date.now();
  let conn: Awaited<ReturnType<typeof connect>> | undefined;
  try {
    conn = await connect(d);
    const version = String(await conn.version()).split(" on ")[0].slice(0, 120);
    return json({ ok: true, ms: Date.now() - t0, version });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  } finally {
    if (conn) await Promise.resolve(conn.close()).catch(() => {});
  }
}
