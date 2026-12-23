"use client";
// Sisi kiri editor: bilah ikon + panel yang dipilih (Explorer atau daftar Kartu).
import { Palette } from "@/components/canvas/Palette";
import { Explorer } from "@/components/explorer/Explorer";
import { useLayout } from "@/stores/layout";
import type { ProjectSummary, WorkflowSummary } from "@/shared/types";
import { ActivityBar } from "./ActivityBar";

export function LeftSide(props: { projects: ProjectSummary[]; list: WorkflowSummary[]; flush: () => Promise<void>; onProjects: (p: ProjectSummary[]) => void }) {
  const view = useLayout((s) => s.leftView);
  const open = useLayout((s) => s.leftOpen);
  return (
    <div className="col-start-1 row-span-2 row-start-1 flex min-h-0 min-w-0 border-r border-line max-[900px]:row-span-1 max-[900px]:row-start-auto max-[900px]:border-r-0">
      <ActivityBar />
      {view === "explorer" ? open && <Explorer {...props} /> : <Palette />}
    </div>
  );
}
