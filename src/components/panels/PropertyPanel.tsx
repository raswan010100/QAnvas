"use client";
import { useRef } from "react";
import { NODES } from "@/components/nodes/registry";
import type { NodeFormProps } from "@/components/nodes/types";
import { Button } from "@/components/ui/button";
import { useEditor, useSelectedNode } from "@/stores/editor";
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

  if (!node) {
    return (
      <aside className={PANEL}>
        <h2 className="mb-2.5 font-display text-[13px] font-semibold text-muted">Properti</h2>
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
      <h2 className="mb-2.5 font-display text-[13px] font-semibold text-muted">{def.title}</h2>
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
