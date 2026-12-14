"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { Canvas } from "@/components/canvas/Canvas";
import { Palette } from "@/components/canvas/Palette";
import { LogPanel } from "@/components/panels/LogPanel";
import { PropertyPanel } from "@/components/panels/PropertyPanel";
import { useAutosave } from "@/hooks/useAutosave";
import { useRun } from "@/hooks/useRun";
import { useEditor } from "@/stores/editor";
import { PANEL_WIDTH, useLayout } from "@/stores/layout";
import type { Workflow, WorkflowSummary } from "@/shared/types";
import { GettingStarted } from "@/components/canvas/GettingStarted";
import { HelpDialog } from "./HelpDialog";
import { Toolbar } from "./Toolbar";
import { RunFromStart } from "@/components/canvas/run-context";

type Props = { initial: Workflow; list: WorkflowSummary[] };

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

function EditorApp({ initial, list: initialList }: Props) {
  const [list, setList] = useState(initialList);

  useEffect(() => useEditor.getState().restoreVars(), []);

  // nama workflow di daftar ikut berubah setelah disimpan
  const flush = useAutosave((name) => setList((l) => l.map((w) => (w.id === initial.id ? { ...w, name } : w))));
  const run = useRun(flush);
  const [help, setHelp] = useState(false);
  const leftOpen = useLayout((s) => s.leftOpen);
  const rightOpen = useLayout((s) => s.rightOpen);
  const columns = {
    "--left": `${PANEL_WIDTH.left[leftOpen ? 0 : 1]}px`,
    "--right": `${PANEL_WIDTH.right[rightOpen ? 0 : 1]}px`,
  } as React.CSSProperties;

  return (
    <div className="grid h-screen grid-rows-[auto_1fr] overflow-hidden max-[900px]:h-auto max-[900px]:overflow-auto">
      <Toolbar list={list} flush={flush} onHelp={() => setHelp(true)} />
      <RunFromStart.Provider value={run}>
      <div
        style={columns}
        className="grid min-h-0 grid-cols-[var(--left)_minmax(0,1fr)_var(--right)] grid-rows-[1fr_180px] max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_55vh_auto_auto]"
      >
        <Palette />
        <Canvas overlay={<GettingStarted onOpenHelp={() => setHelp(true)} />} />
        <PropertyPanel />
        <LogPanel />
      </div>
      </RunFromStart.Provider>
      <HelpDialog open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
