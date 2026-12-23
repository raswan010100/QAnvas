// Salin file report sebuah run ke folder arsip yang sudah diatur.
import { fail, handle, json, type IdParams } from "@/server/http";
import { saveRunReport } from "@/server/reports";

export const dynamic = "force-dynamic";

export const POST = handle(async (_req: Request, { params }: IdParams) => {
  try {
    const { id } = await params;
    return json(await saveRunReport(id));
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
});
