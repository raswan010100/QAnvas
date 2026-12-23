"use client";
import dynamic from "next/dynamic";
import type { ProjectSummary, Workflow, WorkflowSummary } from "@/shared/types";

// Editor sepenuhnya interaktif di browser, jadi tidak dirender di server.
const EditorApp = dynamic(() => import("./editor/EditorApp"), {
  ssr: false,
  loading: () => <div className="grid h-screen place-items-center text-muted">Memuat editor…</div>,
});

export function Editor({ initial, list, projects }: { initial: Workflow; list: WorkflowSummary[]; projects: ProjectSummary[] }) {
  return <EditorApp key={initial.id} initial={initial} list={list} projects={projects} />;
}
