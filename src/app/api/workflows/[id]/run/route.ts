import { getWorkflow } from "@/server/store";
import { reportCards, startRun } from "@/server/engine/runner";
import { checkReportDir } from "@/server/reports";
import { fail, handle, json, type IdParams } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request, { params }: IdParams) => {
  const wf = await getWorkflow((await params).id);
  if (!wf) return fail("Workflow tidak ditemukan", 404);
  // body opsional { startId }: jalankan dari kartu Start itu saja
  const body = (await req.json().catch(() => ({}))) as { startId?: unknown };
  const startId = typeof body.startId === "string" && body.startId ? body.startId : null;
  if (startId && !wf.nodes.some((n: { id: string; type: string }) => n.id === startId && n.type === "start")) return fail("Kartu Start tidak ditemukan", 400);

  // alur yang menghasilkan report wajib punya folder report: report tidak disimpan di folder aplikasi
  const makesReport = reportCards(wf, startId).some((n: { data?: { html?: boolean; pdf?: boolean } }) => n.data?.html || n.data?.pdf);
  if (makesReport) {
    // folder report yang berlaku untuk file ini (diatur di file, folder, atau project-nya)
    const check = await checkReportDir(`w:${wf.id}`);
    if (!check.ok) {
      const how = "Tentukan dulu lewat menu Report → “Pilih folder…” (atau klik kanan › Pengaturan di Explorer), lalu jalankan lagi.";
      const error =
        check.reason === "unset"
          ? `Lokasi penyimpanan report untuk ${check.owner || "file ini"} belum ditentukan. ${how}`
          : check.reason === "notdir"
            ? `Lokasi report “${check.dir}” bukan folder. ${how}`
            : `Folder report “${check.dir}” tidak ditemukan di komputer ini (mungkin dipindah atau dihapus). ${how}`;
      return json({ error, code: "REPORT_DIR_MISSING" }, 409);
    }
  }

  const run = startRun(wf, { startId });
  return json({ runId: run.id }, 202);
});
