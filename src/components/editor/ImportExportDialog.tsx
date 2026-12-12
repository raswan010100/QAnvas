"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useEditor } from "@/stores/editor";
import { SECRET_FIELDS } from "@/shared/constants";
import type { Workflow } from "@/shared/types";

export type DialogMode = "export" | "import" | null;

/** Workflow sebagai JSON tanpa rahasia (password, token, passphrase). */
function exportJson(wf: Workflow) {
  const nodes = wf.nodes.map((n) => {
    const data: Record<string, unknown> = { ...n.data };
    for (const k of SECRET_FIELDS) if (k in data) data[k] = "";
    return { ...n, data };
  });
  return JSON.stringify({ name: wf.name, nodes, edges: wf.edges }, null, 2);
}

export function ImportExportDialog({ mode, onClose }: { mode: DialogMode; onClose: () => void }) {
  const workflow = useEditor((s) => s.workflow);
  const replaceGraph = useEditor((s) => s.replaceGraph);
  const log = useEditor((s) => s.log);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const value = mode === "export" ? exportJson(workflow) : text;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Tidak bisa menyalin otomatis, pilih teks lalu tekan Ctrl/Cmd+C.");
    }
  }

  function load() {
    try {
      const j = JSON.parse(text);
      if (!Array.isArray(j.nodes)) throw new Error('tidak ada "nodes"');
      replaceGraph({ name: j.name || workflow.name, nodes: j.nodes, edges: j.edges || [] });
      log("ok", "Workflow diimpor.");
      setText("");
      onClose();
    } catch (e) {
      setError(`JSON tidak valid: ${(e as Error).message}`);
    }
  }

  const close = () => {
    setError(null);
    onClose();
  };

  return (
    <Dialog
      open={mode !== null}
      onClose={close}
      title={mode === "export" ? "Export workflow (JSON, tanpa password/token)" : "Import, tempel JSON (menggantikan isi workflow ini)"}
      footer={
        <>
          {mode === "export" ? <Button onClick={copy}>{copied ? "Tersalin ✓" : "Salin"}</Button> : <Button variant="primary" onClick={load}>Muat ke workflow ini</Button>}
          <Button onClick={close}>Tutup</Button>
        </>
      }
    >
      <Textarea mono spellCheck={false} className="min-h-80 flex-1" value={value} readOnly={mode === "export"} onChange={(e) => setText(e.target.value)} />
      {error && <p className="text-xs text-danger">{error}</p>}
    </Dialog>
  );
}
