import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkflow, listWorkflows, markDiskLoaded, toPublic } from "@/server/store";
import { listProjects } from "@/server/projects";
import { Editor } from "@/components/Editor";
import type { ProjectSummary, Workflow, WorkflowSummary } from "@/shared/types";

export const dynamic = "force-dynamic";

/** File dari disk yang isinya bukan alur QAnvas (rusak / bukan JSON) tidak bisa dibaca. */
async function load(id: string) {
  try {
    return { wf: await getWorkflow(id) };
  } catch (e) {
    return { wf: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { wf } = await load((await params).id);
  return { title: wf ? `${wf.name} · QAnvas` : "QAnvas" };
}

export default async function WorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { wf, error } = await load(id);
  if (error) {
    // kembali ke file lain (bukan file ini, supaya tidak terbuka lagi)
    const other = (await listWorkflows()).find((w) => w.id !== id);
    return (
      <main className="grid min-h-screen place-items-center bg-canvas p-6">
        <div role="alert" className="max-w-xl rounded-2xl border border-danger/40 bg-panel p-6 shadow-sm">
          <h1 className="mb-2 font-display text-lg font-semibold text-danger">File tidak bisa dibuka</h1>
          <p className="mb-4 break-words text-sm">{error}</p>
          <p className="mb-4 text-[13px] text-muted">Perbaiki atau ganti file itu di luar QAnvas, lalu buka lagi. File lain tetap bisa dipakai.</p>
          <Link
            href={other ? `/workflows/${other.id}` : "/"}
            className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:opacity-90"
          >
            Kembali ke QAnvas
          </Link>
        </div>
      </main>
    );
  }
  if (!wf) notFound();
  // file dari disk: catat versi yang dibuka (perubahan dari luar QAnvas sesudah ini terdeteksi saat menyimpan)
  if (wf.disk) await markDiskLoaded(wf.id);
  const [list, projects]: [WorkflowSummary[], ProjectSummary[]] = await Promise.all([listWorkflows(), listProjects()]);
  return <Editor initial={toPublic(wf) as Workflow} list={list} projects={projects} />;
}
