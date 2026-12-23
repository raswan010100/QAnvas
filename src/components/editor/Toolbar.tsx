"use client";
import { useEffect, useState, useMemo } from "react";
import { BookOpen, Braces, CircleHelp, ClipboardCheck, FileText, GitBranch, Loader2 } from "lucide-react";
import { api, NEED_REPORT_FOLDER } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useEditor, type SaveState } from "@/stores/editor";
import type { ProjectSummary } from "@/shared/types";
import { ImportDialog } from "./ImportDialog";
import { WorkflowVarsDialog } from "./WorkflowVarsDialog";
import { LibraryDialog } from "./LibraryDialog";
import { RepositoryDialog } from "./RepositoryDialog";
import { ReportsDialog } from "./ReportsDialog";
import { TestRailDialog } from "./TestRailDialog";
import { downloadWorkflow } from "@/lib/workflow-file";
import { ThemeMenu } from "./ThemeMenu";

const SAVE_LABEL: Record<SaveState, string> = { idle: "", saving: "Menyimpan…", saved: "Tersimpan", error: "Gagal simpan" };
const headerInput = "min-h-9 rounded-lg border border-white/25 bg-white/10 px-2.5 text-white placeholder:text-white/60";

export function Toolbar({ projects, flush, onHelp }: { projects: ProjectSummary[]; flush: () => Promise<void>; onHelp: () => void }) {
  const workflow = useEditor((s) => s.workflow);
  // project yang sedang dibuka = project file ini; Repository, Report & TestRail memakai pengaturan project ini.
  // Membuat / memindah / menghapus project, folder, dan file dilakukan di Explorer (panel kiri).
  const projectId = workflow.project || "default";
  const projectName = projects.find((p) => p.id === projectId)?.name ?? "Default";
  const crumbs = [projectName, ...(workflow.folder ? workflow.folder.split("/") : [])];
  const saveState = useEditor((s) => s.saveState);
  // alur Start yang sedang berjalan (bisa lebih dari satu sekaligus)
  const runs = useEditor((s) => s.runs);
  const runningNames = useMemo(() => Object.values(runs).filter((r) => r.running).map((r) => r.name), [runs]);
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
  const [repoOpen, setRepoOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [testrailOpen, setTestrailOpen] = useState(false);
  // pesan dari run yang ditolak karena folder report belum ditentukan (ditampilkan di dialog Report)
  const [reportsNotice, setReportsNotice] = useState<string | null>(null);
  useEffect(() => {
    const onNeed = (e: Event) => {
      setReportsNotice((e as CustomEvent<string>).detail);
      setReportsOpen(true);
    };
    window.addEventListener(NEED_REPORT_FOLDER, onNeed);
    return () => window.removeEventListener(NEED_REPORT_FOLDER, onNeed);
  }, []);
  // pesan dari panel Repository sebelum halaman dimuat ulang (setelah mengambil versi resmi)
  useEffect(() => {
    try {
      const msg = sessionStorage.getItem("qa-repo-notice");
      if (msg) {
        sessionStorage.removeItem("qa-repo-notice");
        useEditor.getState().log("ok", msg);
      }
    } catch {}
  }, []);
  // penanda versi skenario workflow ini (dari catatan lokal, tanpa menghubungi GitLab / GitHub)
  const [repoBadge, setRepoBadge] = useState<{ configured: boolean; state: string; label: string } | null>(null);
  useEffect(() => {
    if (saveState === "saving" || repoOpen) return;
    let alive = true;
    api.repo.local(workflow.id).then((b) => alive && setRepoBadge(b)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [workflow.id, saveState, repoOpen]);
  const setVarsConfig = useEditor((s) => s.setVarsConfig);
  const log = useEditor((s) => s.log);

  return (
    <header className="flex flex-wrap items-center gap-2.5 bg-accent px-4 py-2.5 text-white">
      <h1 className="font-display text-lg font-semibold" title="QAnvas: draw your tests, run your quality">QAnvas</h1>
      <div className="mr-auto flex flex-wrap items-center gap-1.5">
        <nav aria-label="Lokasi file" className="flex min-w-0 max-w-80 items-center gap-1 text-[13px] text-white/85" title={`${crumbs.join(" / ")} / ${workflow.name}${workflow.disk ? ` · disimpan langsung di ${workflow.disk.path}` : ""}`}>
          {crumbs.map((c, i) => (
            <span key={i} className={i === 0 ? "truncate font-semibold text-white" : "truncate"}>
              {c}
              <span className="px-1 text-white/50">/</span>
            </span>
          ))}
        </nav>
        <input aria-label="Nama file" className={`${headerInput} w-48`} value={workflow.name} placeholder="Nama file" onChange={(e) => setName(e.target.value)} />
        <span className="min-w-20 text-xs opacity-80" title="Perubahan disimpan otomatis">{SAVE_LABEL[saveState]}</span>
      </div>
      <Button variant="onAccent" onClick={onHelp} title="Cara memakai QAnvas"><CircleHelp className="size-4" />Panduan</Button>
      <Button
        variant="onAccent"
        onClick={() => log("ok", `Workflow diekspor ke file ${downloadWorkflow(workflow)} (tanpa password/token).`)}
        title="Unduh workflow sebagai file .json (tanpa password/token)"
      >
        Export
      </Button>
      <Button variant="onAccent" onClick={() => setImporting(true)} title="Buka workflow dari file .qanvas.json">Import</Button>
      <Button variant="onAccent" onClick={() => setVarsOpen(true)} title="Variabel yang berlaku untuk semua kartu, dan profil lingkungan">
        <Braces className="size-4" />
        Variabel{workflow.vars?.length ? ` (${workflow.vars.length})` : ""}
      </Button>
      <Button variant="onAccent" onClick={() => setLibraryOpen(true)} title="Pustaka nilai: penjelasan semua variabel, pembuat nilai, dan format">
        <BookOpen className="size-4" />
        Pustaka
      </Button>
      <Button variant="onAccent" onClick={() => setTestrailOpen(true)} title="Hubungkan project ini ke TestRail: hasil run dikirim ke test case yang ditautkan di kartu Start">
        <ClipboardCheck className="size-4" />
        TestRail
      </Button>
      <Button variant="onAccent" onClick={() => setReportsOpen(true)} title="Riwayat report semua run; simpan report ke folder arsip di komputer">
        <FileText className="size-4" />
        Report
      </Button>
      <Button
        variant="onAccent"
        onClick={() => setRepoOpen(true)}
        title={repoBadge?.configured ? `Skenario bersama tim. Workflow ini: ${repoBadge.label}` : "Hubungkan ke GitLab / GitHub tim: satu sumber skenario yang disetujui bersama"}
      >
        <GitBranch className="size-4" />
        Repository
        {repoBadge?.configured && repoBadge.state !== "unlinked" && (
          <span
            data-repo-badge={repoBadge.state}
            className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${repoBadge.state === "official" ? "bg-white text-success" : "bg-warning text-ink"}`}
          >
            {repoBadge.state === "official" ? (repoBadge.label.match(/v\d+/)?.[0] ?? "resmi") : "draft"}
          </span>
        )}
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
      {runningNames.length > 0 && (
        <span role="status" className="inline-flex h-9 items-center gap-2 rounded-lg bg-white/15 px-3 text-sm font-medium text-white" title={runningNames.join(", ")}>
          <Loader2 className="size-4 animate-spin" />
          {runningNames.length === 1 ? `Berjalan dari ${runningNames[0]}` : `${runningNames.length} alur berjalan`}…
        </span>
      )}
      <ImportDialog open={importing} onClose={() => setImporting(false)} flush={flush} project={projectId} folder={workflow.folder || ""} />
      {varsOpen && <WorkflowVarsDialog open onClose={() => setVarsOpen(false)} />}
      <LibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      {repoOpen && <RepositoryDialog open onClose={() => setRepoOpen(false)} flush={flush} project={`w:${workflow.id}`} projectName={projectName} />}
      {reportsOpen && (
        <ReportsDialog
          open
          onClose={() => {
            setReportsOpen(false);
            setReportsNotice(null);
          }}
          project={`w:${workflow.id}`}
          projectName={projectName}
          notice={reportsNotice}
        />
      )}
      {testrailOpen && <TestRailDialog open onClose={() => setTestrailOpen(false)} project={`w:${workflow.id}`} projectName={projectName} />}
    </header>
  );
}
