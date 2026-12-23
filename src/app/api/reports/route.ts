// Daftar run (milik satu project) yang punya report + folder tujuan report project itu.
import { body, handle, json } from "@/server/http";
import { listReportRuns, publicReportSettings, readReportSettings, saveReportSettings } from "@/server/reports";

export const dynamic = "force-dynamic";

const projectParam = (req: Request) => new URL(req.url).searchParams.get("project") ?? "";

export const GET = handle(async (req: Request) => {
  const project = projectParam(req);
  return json({ settings: publicReportSettings(await readReportSettings(project)), runs: await listReportRuns(project) });
});

export const PUT = handle(async (req: Request) => json(publicReportSettings(await saveReportSettings(projectParam(req), await body(req)))));
