import { redirect } from "next/navigation";
import { listWorkflows, saveWorkflow, newId } from "@/server/store";
import { sampleWorkflow } from "@/lib/samples";

export const dynamic = "force-dynamic";

/**
 * Buka workflow yang terakhir diubah, diutamakan di project yang diminta lewat ?project=…
 * (misal setelah file terakhir yang dibuka dihapus). Aplikasi yang benar-benar baru mendapat contoh.
 */
export default async function Home({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const want = (await searchParams).project;
  const all = await listWorkflows();
  const id = (want && all.find((w) => w.project === want)?.id) || all[0]?.id || (await saveWorkflow(newId(), sampleWorkflow())).id;
  redirect(`/workflows/${id}`);
}
