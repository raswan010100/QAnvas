"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, Play } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useEditor, type SaveState } from "@/stores/editor";
import type { WorkflowSummary } from "@/shared/types";
import { ImportDialog } from "./ImportDialog";
import { downloadWorkflow } from "@/lib/workflow-file";
import { ThemeMenu } from "./ThemeMenu";

const SAVE_LABEL: Record<SaveState, string> = { idle: "", saving: "Menyimpan…", saved: "Tersimpan", error: "Gagal simpan" };
const headerInput = "min-h-9 rounded-lg border border-white/25 bg-white/10 px-2.5 text-white placeholder:text-white/60";

export function Toolbar({ list, flush, run, onHelp }: { list: WorkflowSummary[]; flush: () => Promise<void>; run: () => void; onHelp: () => void }) {
  const router = useRouter();
  const workflow = useEditor((s) => s.workflow);
  const saveState = useEditor((s) => s.saveState);
  const running = useEditor((s) => s.running);
  const setName = useEditor((s) => s.setName);
  const [importing, setImporting] = useState(false);
  const log = useEditor((s) => s.log);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function open(id: string) {
    await flush();
    router.push(`/workflows/${id}`);
  }

  async function create() {
    await flush();
    const wf = await api.createWorkflow({
      name: "Workflow baru",
      nodes: [{ id: "n1", type: "start", position: { x: 40, y: 120 }, data: { name: "Start" } }],
      edges: [],
    });
    router.push(`/workflows/${wf.id}`);
  }

  // klik pertama minta konfirmasi, klik kedua (dalam 3 detik) menghapus
  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    await api.deleteWorkflow(workflow.id);
    router.push("/");
  }

  return (
    <header className="flex flex-wrap items-center gap-2.5 bg-accent px-4 py-2.5 text-white">
      <h1 className="font-display text-lg font-semibold" title="QAnvas: draw your tests, run your quality">QAnvas</h1>
      <div className="mr-auto flex flex-wrap items-center gap-1.5">
        <select aria-label="Pilih workflow" className={headerInput} value={workflow.id} onChange={(e) => open(e.target.value)}>
          {list.map((w) => (
            <option key={w.id} value={w.id} className="text-ink">
              {w.id === workflow.id ? workflow.name : w.name}
            </option>
          ))}
        </select>
        <input aria-label="Nama workflow" className={`${headerInput} w-52`} value={workflow.name} placeholder="Nama workflow" onChange={(e) => setName(e.target.value)} />
        <span className="min-w-20 text-xs opacity-80" title="Perubahan disimpan otomatis">{SAVE_LABEL[saveState]}</span>
      </div>
      <Button variant="onAccent" onClick={onHelp} title="Cara memakai QAnvas"><CircleHelp className="size-4" />Panduan</Button>
      <Button variant="onAccent" onClick={create} title="Buat workflow kosong baru">+ Baru</Button>
      <Button variant="onAccent" onClick={remove} title="Hapus workflow ini (klik dua kali)">{confirmDelete ? "Klik lagi untuk hapus" : "Hapus"}</Button>
      <Button
        variant="onAccent"
        onClick={() => log("ok", `Workflow diekspor ke file ${downloadWorkflow(workflow)} (tanpa password/token).`)}
        title="Unduh workflow sebagai file .json (tanpa password/token)"
      >
        Export
      </Button>
      <Button variant="onAccent" onClick={() => setImporting(true)} title="Buka workflow dari file .json">Import</Button>
      <ThemeMenu />
      <Button variant="inverse" onClick={run} disabled={running} title="Simpan lalu jalankan workflow dari kartu Start">
        <Play className="size-4" />
        {running ? "Berjalan…" : "Jalankan"}
      </Button>
      <ImportDialog open={importing} onClose={() => setImporting(false)} flush={flush} />
    </header>
  );
}
