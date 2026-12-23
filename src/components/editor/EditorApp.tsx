"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { Canvas } from "@/components/canvas/Canvas";
import { LogPanel } from "@/components/panels/LogPanel";
import { PropertyPanel } from "@/components/panels/PropertyPanel";
import { useAutosave } from "@/hooks/useAutosave";
import { useRun } from "@/hooks/useRun";
import { useEditor } from "@/stores/editor";
import { ACTIVITY_WIDTH, PANEL_WIDTH, leftPanelWidth, useLayout } from "@/stores/layout";
import { LeftSide } from "./LeftSide";
import type { ProjectSummary, Workflow, WorkflowSummary } from "@/shared/types";
import { GettingStarted } from "@/components/canvas/GettingStarted";
import { HelpDialog } from "./HelpDialog";
import { Toolbar } from "./Toolbar";
import { RunFromStart } from "@/components/canvas/run-context";
import { useSingleTab } from "@/hooks/useSingleTab";
import { TabLockOverlay } from "./TabLockOverlay";

type Props = { initial: Workflow; list: WorkflowSummary[]; projects: ProjectSummary[] };

/**
 * Isi store dengan workflow ini dulu (sebelum layar digambar), baru tampilkan editor.
 * Mengisi store di tengah render memicu peringatan React karena komponen workflow
 * sebelumnya masih terpasang saat berpindah workflow.
 */
export default function EditorRoot(props: Props) {
  // isi store sebelumnya; editor tampil setelah isinya diganti workflow ini
  const [before] = useState(() => useEditor.getState().workflow);
  const current = useEditor((s) => s.workflow);
  useLayoutEffect(() => {
    useEditor.getState().load(props.initial);
    // key di Editor.tsx membuat komponen ini dipasang ulang untuk setiap workflow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return current !== before ? <EditorApp {...props} /> : null;
}

function EditorApp({ initial, list, projects: initialProjects }: Props) {
  // daftar project bisa berubah dari Explorer (project baru, ganti nama): toolbar ikut memakai nama terbaru
  const [projects, setProjects] = useState(initialProjects);

  useEffect(() => useEditor.getState().restoreVars(), []);

  // satu workflow hanya boleh diedit di satu tab; tab kedua terkunci (lihat overlay di bawah)
  const { blocked, takeOver, taking, onRelease } = useSingleTab(initial.id);
  // autosave dihentikan saat tab terkunci (Explorer menampilkan nama file yang sedang dibuka langsung dari editor)
  const flush = useAutosave(undefined, blocked);
  // tab lain mengambil alih: simpan perubahan terakhir dulu supaya terbaca di sana setelah dimuat ulang
  useEffect(() => {
    onRelease(flush);
    return () => onRelease(null);
  }, [flush, onRelease]);
  const run = useRun(flush);
  const [help, setHelp] = useState(false);
  const leftOpen = useLayout((s) => s.leftOpen);
  const leftView = useLayout((s) => s.leftView);
  const rightOpen = useLayout((s) => s.rightOpen);
  const columns = {
    "--left": `${ACTIVITY_WIDTH + leftPanelWidth(leftView, leftOpen)}px`,
    "--right": `${PANEL_WIDTH.right[rightOpen ? 0 : 1]}px`,
  } as React.CSSProperties;

  return (
    <div className="grid h-screen grid-rows-[auto_1fr] overflow-hidden max-[900px]:h-auto max-[900px]:overflow-auto">
      <Toolbar projects={projects} flush={flush} onHelp={() => setHelp(true)} />
      <RunFromStart.Provider value={run}>
      <div
        style={columns}
        className="grid min-h-0 grid-cols-[var(--left)_minmax(0,1fr)_var(--right)] grid-rows-[1fr_180px] max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_55vh_auto_auto]"
      >
        <LeftSide projects={projects} list={list} flush={flush} onProjects={setProjects} />
        <Canvas overlay={<GettingStarted onOpenHelp={() => setHelp(true)} />} />
        <PropertyPanel />
        <LogPanel />
      </div>
      </RunFromStart.Provider>
      <HelpDialog open={help} onClose={() => setHelp(false)} />
      {blocked && <TabLockOverlay onTakeOver={takeOver} taking={taking} />}
    </div>
  );
}
