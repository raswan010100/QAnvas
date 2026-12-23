"use client";
// Import workflow dari file .qanvas.json (file lain ditolak): pilih/seret file, lihat ringkasannya, lalu buat workflow baru
// atau ganti isi workflow yang sedang dibuka.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileJson, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { checkWorkflowFileName, parseWorkflowFile, type WorkflowFile } from "@/lib/workflow-file";
import { notQanvasContentMessage } from "@/shared/qanvas-file";
import { useEditor } from "@/stores/editor";
import { NODE_METAS } from "@/components/nodes/metas";

const MAX_MB = 10;

export function ImportDialog({ open, onClose, flush, project, folder }: { open: boolean; onClose: () => void; flush: () => Promise<void>; project: string; folder: string }) {
  const router = useRouter();
  const current = useEditor((s) => s.workflow);
  const replaceGraph = useEditor((s) => s.replaceGraph);
  const log = useEditor((s) => s.log);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; wf: WorkflowFile } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setFile(null);
    setError(null);
    setOver(false);
    if (input.current) input.current.value = "";
  };
  const close = () => {
    reset();
    onClose();
  };

  async function read(f: File | undefined) {
    if (!f) return;
    setError(null);
    setFile(null);
    // hanya file .qanvas.json
    try {
      checkWorkflowFileName(f.name);
    } catch (e) {
      return setError((e as Error).message);
    }
    if (f.size > MAX_MB * 1024 * 1024) return setError(`File terlalu besar (maksimal ${MAX_MB} MB).`);
    try {
      setFile({ name: f.name, wf: parseWorkflowFile(await f.text()) });
    } catch (e) {
      setError(notQanvasContentMessage(f.name, (e as Error).message));
    }
  }

  async function asNew() {
    if (!file) return;
    setBusy(true);
    try {
      await flush();
      // masuk ke project & folder file yang sedang dibuka
      const wf = await api.createWorkflow({ ...file.wf, project, folder });
      close();
      router.push(`/workflows/${wf.id}`);
    } catch (e) {
      setError(`Gagal membuat workflow: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function replace() {
    if (!file) return;
    replaceGraph(file.wf);
    log("ok", `Workflow diimpor dari ${file.name} (${file.wf.nodes.length} kartu).`);
    close();
  }

  const counts = file
    ? Object.entries(
        file.wf.nodes.reduce<Record<string, number>>((m, n) => ((m[n.type] = (m[n.type] || 0) + 1), m), {}),
      ).map(([t, k]) => `${k} ${NODE_METAS[t as keyof typeof NODE_METAS]?.title ?? t}`)
    : [];

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Import workflow dari file"
      footer={
        file ? (
          <>
            <Button variant="danger" className="mr-auto" onClick={replace} disabled={busy} title={`Isi "${current.name}" diganti isi file ini`}>
              Ganti isi workflow ini
            </Button>
            <Button onClick={reset} disabled={busy}>Pilih file lain</Button>
            <Button variant="primary" onClick={asNew} disabled={busy}>{busy ? "Membuat…" : "Buat workflow baru"}</Button>
          </>
        ) : (
          <Button onClick={close}>Tutup</Button>
        )
      }
    >
      <input ref={input} type="file" accept=".qanvas.json,.json" className="hidden" onChange={(e) => read(e.target.files?.[0])} aria-label="Pilih file workflow" />
      {!file ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            read(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            over ? "border-accent bg-accent/10" : "border-line hover:border-accent/60 hover:bg-canvas",
          )}
        >
          <Upload className="size-7 text-muted" />
          <span className="font-semibold">Pilih file .qanvas.json</span>
          <span className="text-[12.5px] text-muted">atau seret file hasil Export ke sini</span>
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3.5">
            <FileJson className="mt-0.5 size-6 flex-none text-accent" />
            <div className="min-w-0">
              <div className="truncate font-semibold">{file.wf.name}</div>
              <div className="truncate text-[12.5px] text-muted">{file.name}</div>
              <div className="mt-1 text-[12.5px]">
                {file.wf.nodes.length} kartu, {file.wf.edges.length} sambungan
                {counts.length > 0 && <span className="text-muted"> · {counts.join(", ")}</span>}
              </div>
            </div>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-muted">
            <li><b className="text-ink">Buat workflow baru</b>: isi file disimpan sebagai workflow terpisah; workflow yang sedang dibuka tidak berubah.</li>
            <li><b className="text-ink">Ganti isi workflow ini</b>: kartu dan sambungan “{current.name}” diganti isi file.</li>
            <li>Password, token, dan passphrase tidak ikut di file export, jadi perlu diisi lagi di kartu yang memakainya.</li>
          </ul>
        </div>
      )}
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
    </Dialog>
  );
}
