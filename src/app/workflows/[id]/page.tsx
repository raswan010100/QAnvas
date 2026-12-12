import { notFound } from "next/navigation";
import { getWorkflow, listWorkflows, toPublic } from "@/server/store";
import { Editor } from "@/components/Editor";
import type { Workflow, WorkflowSummary } from "@/shared/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const wf = await getWorkflow((await params).id);
  return { title: wf ? `${wf.name} · QA Flow` : "QA Flow" };
}

export default async function WorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const wf = await getWorkflow((await params).id);
  if (!wf) notFound();
  const list: WorkflowSummary[] = await listWorkflows();
  return <Editor initial={toPublic(wf) as Workflow} list={list} />;
}
