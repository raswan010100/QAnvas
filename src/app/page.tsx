import { redirect } from "next/navigation";
import { listWorkflows, saveWorkflow, newId } from "@/server/store";
import { sampleWorkflow } from "@/lib/samples";

export const dynamic = "force-dynamic";

/** Buka workflow yang terakhir diubah; buat contoh kalau belum ada sama sekali. */
export default async function Home() {
  const list = await listWorkflows();
  const id = list[0]?.id ?? (await saveWorkflow(newId(), sampleWorkflow())).id;
  redirect(`/workflows/${id}`);
}
