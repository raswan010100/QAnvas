"use client";
import { useRef } from "react";
import { NODES } from "@/components/nodes/registry";
import type { NodeFormProps } from "@/components/nodes/types";
import { Button } from "@/components/ui/button";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { cn } from "@/lib/utils";
import { useEditor, useSelectedNode } from "@/stores/editor";
import { useLayout } from "@/stores/layout";
import { problems } from "@/shared/validate";
import type { NodeType } from "@/shared/types";
import { CardHelp } from "./CardHelp";
import { VariableHint } from "./VariableHint";

type Field = HTMLInputElement | HTMLTextAreaElement;
const PANEL = "col-start-3 row-span-2 row-start-1 overflow-auto border-l border-line bg-panel p-4 max-[900px]:col-start-1 max-[900px]:row-span-1 max-[900px]:row-start-auto";

/** Panel kanan: form kartu yang dipilih, daftar masalah, dan chip variabel. */
export function PropertyPanel() {
  const node = useSelectedNode();
  const workflowId = useEditor((s) => s.workflow.id);
  const updateNode = useEditor((s) => s.updateNode);
  const removeNode = useEditor((s) => s.removeNode);
  const lastField = useRef<Field | null>(null);
  const open = useLayout((s) => s.rightOpen);
  const toggle = useLayout((s) => s.toggle);

  // diperkecil: strip tipis berisi nama kartu terpilih (dan ⚠ kalau isiannya belum lengkap); klik untuk membuka
  if (!open) {
    const title = node ? String(node.data.name || NODES[node.type].title) : "Properti";
    const warn = node ? problems(node).length > 0 : false;
    return (
      <aside className={cn(PANEL, "flex flex-col items-center gap-3 overflow-hidden px-1.5 py-3")}>
        <PanelToggle side="right" />
        <button
          type="button"
          onClick={() => toggle("right")}
          title="Buka panel properti"
          className="flex min-h-0 items-center gap-1.5 text-[13px] font-semibold text-muted [writing-mode:vertical-rl] hover:text-ink"
        >
          <span className="truncate">{title}</span>
          {warn && <span className="text-danger" title="Isian kartu belum lengkap">⚠</span>}
        </button>
      </aside>
    );
  }

  const header = (title: string) => (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h2 className="min-w-0 truncate font-display text-[13px] font-semibold text-muted">{title}</h2>
      <PanelToggle side="right" className="-mr-1.5" />
    </div>
  );

  if (!node) {
    return (
      <aside className={PANEL}>
        {header("Properti")}
        <p className="text-muted">Pilih sebuah kartu untuk mengatur isinya.</p>
      </aside>
    );
  }

  const def = NODES[node.type];
  const Form = def.Form as React.ComponentType<NodeFormProps<NodeType>>;
  const issues = problems(node);

  return (
    <aside
      className={PANEL}
      onFocus={(e) => {
        if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && /^(text|url|search|)$/.test(e.target.type))) {
          lastField.current = e.target;
        }
      }}
    >
      {header(def.title)}
      <CardHelp key={`help-${node.type}`} type={node.type} />
      <Form key={node.id} nodeId={node.id} workflowId={workflowId} data={node.data} update={(fn) => updateNode(node.id, fn)} />
      {issues.length > 0 && (
        <ul className="mt-3.5 space-y-0.5 text-[12.5px] text-danger">
          {issues.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
      {node.type !== "start" && <VariableHint getField={() => lastField.current} />}
      <Button variant="danger" className="mt-4 w-full" onClick={() => removeNode(node.id)}>Hapus kartu</Button>
    </aside>
  );
}
