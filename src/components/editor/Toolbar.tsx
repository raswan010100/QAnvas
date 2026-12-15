"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Braces, CircleHelp, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useEditor, type SaveState } from "@/stores/editor";
import type { WorkflowSummary } from "@/shared/types";
import { ImportDialog } from "./ImportDialog";
import { WorkflowVarsDialog } from "./WorkflowVarsDialog";
import { LibraryDialog } from "./LibraryDialog";
import { downloadWorkflow } from "@/lib/workflow-file";
import { ThemeMenu } from "./ThemeMenu";

const SAVE_LABEL: Record<SaveState, string> = { idle: "", saving: "Menyimpan…", saved: "Tersimpan", error: "Gagal simpan" };
const headerInput = "min-h-9 rounded-lg border border-white/25 bg-white/10 px-2.5 text-white placeholder:text-white/60";

export function Toolbar({ list, flush, onHelp }: { list: WorkflowSummary[]; flush: () => Promise<void>; onHelp: () => void }) {
  const router = useRouter();
  const workflow = useEditor((s) => s.workflow);
  const saveState = useEditor((s) => s.saveState);
  const running = useEditor((s) => s.running);
  // nama kartu Start yang sedang berjalan, untuk penanda di toolbar
  const runningName = useEditor((s) => s.workflow.nodes.find((n) => n.id === s.runningStart)?.data.name);
  const setName = useEditor((s) => s.setName);
  const [importing, setImporting] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  // Pustaka juga bisa dibuka dari panel kanan (openLibrary)
  useEffect(() => {
    const open = () => setLibraryOpen(true);
    window.addEventListener("qa-open-library", open);
    return () => window.removeEventListener("qa-open-library", open);
  }, []);
  const setVarsConfig = useEditor((s) => s.setVarsConfig);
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
        <select aria-label="Pilih workflow" className={`${headerInput} w-44`} value={workflow.id} onChange={(e) => open(e.target.value)}>
          {list.map((w) => (
            <option key={w.id} value={w.id} className="text-ink">
              {w.id === workflow.id ? workflow.name : w.name}
            </option>
          ))}
        </select>
        <input aria-label="Nama workflow" className={`${headerInput} w-44`} value={workflow.name} placeholder="Nama workflow" onChange={(e) => setName(e.target.value)} />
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
      <Button variant="onAccent" onClick={() => setVarsOpen(true)} title="Variabel yang berlaku untuk semua kartu, dan profil lingkungan">
        <Braces className="size-4" />
        Variabel{workflow.vars?.length ? ` (${workflow.vars.length})` : ""}
      </Button>
      <Button variant="onAccent" onClick={() => setLibraryOpen(true)} title="Pustaka nilai: penjelasan semua variabel, pembuat nilai, dan format">
        <BookOpen className="size-4" />
        Pustaka
      </Button>
      <ThemeMenu />
      {(workflow.profiles?.length ?? 0) > 0 && (
        <select
          aria-label="Profil lingkungan"
          title="Profil lingkungan yang dipakai saat menjalankan workflow"
          className={`${headerInput} w-28`}
          value={workflow.profile ?? ""}
          onChange={(e) => setVarsConfig({ profile: e.target.value })}
        >
          <option value="" className="text-ink">Bawaan</option>
          {workflow.profiles!.map((p) => (
            <option key={p} value={p} className="text-ink">{p}</option>
          ))}
        </select>
      )}
      {running && (
        <span role="status" className="inline-flex h-9 items-center gap-2 rounded-lg bg-white/15 px-3 text-sm font-medium text-white">
          <Loader2 className="size-4 animate-spin" />
          Berjalan{runningName ? ` dari ${runningName}` : ""}…
        </span>
      )}
      <ImportDialog open={importing} onClose={() => setImporting(false)} flush={flush} />
      {varsOpen && <WorkflowVarsDialog open onClose={() => setVarsOpen(false)} />}
      <LibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
    </header>
  );
}
