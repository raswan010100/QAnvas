"use client";
// Pengaturan satu tingkat di Explorer (project, folder/subproject, atau file): Repository (GitLab/GitHub),
// TestRail, dan folder report. Folder & file bisa "ikut induk" (pengaturan folder di atasnya / project)
// atau "atur sendiri"; yang di bawahnya otomatis ikut kecuali mengatur sendiri juga.
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, FolderOpen, GitBranch, Loader2, Settings2, ClipboardCheck } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { RepoSettingsForm } from "@/components/editor/RepositoryDialog";
import { TestRailPanel } from "@/components/editor/TestRailDialog";
import { ReportFolderPicker } from "./ReportFolderPicker";
import { api, type ReportSettings } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { RepoSettings, SettingKind, SettingOrigin, TestRailSettings } from "@/shared/types";

export type SettingsTarget = {
  /** alamat tingkat: id project, f:<project>:<folder>, atau w:<id file> */
  scope: string;
  level: "project" | "folder" | "file";
  /** misal project “easycash”, folder “Login/Valid”, file “Realisasi” */
  label: string;
  /** nama project (untuk judul) */
  projectName: string;
};

const TABS: [SettingKind, string][] = [
  ["repo", "Repository"],
  ["testrail", "TestRail"],
  ["report", "Folder report"],
];

export function SettingsDialog({
  target,
  initialTab = "repo",
  onClose,
  onChanged,
}: {
  target: SettingsTarget;
  initialTab?: SettingKind;
  onClose: () => void;
  /** ada pengaturan yang berubah (penanda di Explorer perlu diperbarui) */
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<SettingKind>(initialTab);
  const title = (
    <span className="flex items-center gap-2">
      <Settings2 className="size-4 text-accent" />
      Pengaturan
      <span className="rounded-full bg-accent/12 px-2 py-px text-[11.5px] font-medium text-accent">{target.label}</span>
      {target.level !== "project" && <span className="text-xs font-normal text-muted">di project {target.projectName}</span>}
    </span>
  );
  return (
    <Dialog open onClose={onClose} title={title} footer={<Button onClick={onClose}>Tutup</Button>}>
      <div className="flex min-h-0 flex-col gap-3">
        <div role="tablist" className="flex gap-1 border-b border-line">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px]",
                tab === k ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {k === "repo" ? <GitBranch className="size-4" /> : k === "testrail" ? <ClipboardCheck className="size-4" /> : <FolderOpen className="size-4" />}
              {label}
            </button>
          ))}
        </div>
        <KindSection key={tab} kind={tab} target={target} onChanged={onChanged} />
      </div>
    </Dialog>
  );
}

type Loaded =
  | { kind: "repo"; s: RepoSettings }
  | { kind: "testrail"; s: TestRailSettings }
  | { kind: "report"; s: ReportSettings };

async function load(kind: SettingKind, scope: string): Promise<Loaded> {
  if (kind === "repo") return { kind, s: await api.repo.settings(scope) };
  if (kind === "testrail") return { kind, s: await api.testrail.settings(scope) };
  return { kind, s: (await api.reports.list(scope)).settings };
}

/** Ringkasan pengaturan yang berlaku, untuk mode "ikut induk". */
function summary(d: Loaded): { ok: boolean; text: string } {
  if (d.kind === "repo") {
    const s = d.s;
    if (!s.configured) return { ok: false, text: "Belum terhubung ke GitLab / GitHub" };
    return { ok: true, text: `${s.provider === "github" ? "GitHub" : "GitLab"} · ${s.project} · branch ${s.branch} · folder ${s.folder}/` };
  }
  if (d.kind === "testrail") {
    const s = d.s;
    if (!s.configured) return { ok: false, text: "Belum terhubung ke TestRail" };
    return { ok: true, text: `${s.url.replace(/^https?:\/\//, "")} · project P${s.projectId}${s.suiteId ? ` · suite S${s.suiteId}` : ""} · ${s.runMode === "existing" ? `Test Run R${s.runId}` : "Test Run baru setiap run"}` };
  }
  return d.s.archiveDir ? { ok: true, text: d.s.archiveDir } : { ok: false, text: "Folder report belum ditentukan" };
}

const WHAT: Record<SettingKind, string> = { repo: "repo", testrail: "TestRail", report: "folder report" };

function KindSection({ kind, target, onChanged }: { kind: SettingKind; target: SettingsTarget; onChanged: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"inherit" | "own">(target.level === "project" ? "own" : "inherit");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /** dinaikkan setelah simpan supaya form dimuat ulang dari server */
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    setError("");
    try {
      const d = await load(kind, target.scope);
      setData(d);
      setMode(target.level === "project" || d.s.own ? "own" : "inherit");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [kind, target.scope, target.level]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat pengaturan saat tab dibuka
    reload();
  }, [reload]);

  /** kembali ikut induk: hapus pengaturan milik tingkat ini */
  async function inherit() {
    if (!data?.s.own) {
      setMode("inherit");
      return;
    }
    if (!window.confirm(`Hapus pengaturan ${WHAT[kind]} milik ${target.label} dan kembali ikut induknya?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      if (kind === "repo") await api.repo.saveSettings(target.scope, { inherit: true });
      else if (kind === "testrail") await api.testrail.save(target.scope, { inherit: true });
      else await api.reports.saveConfig(target.scope, null);
      await reload();
      onChanged();
      setMsg({ ok: true, text: `Sekarang ikut pengaturan induk.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function saved(text: string) {
    await reload();
    setVersion((v) => v + 1);
    onChanged();
    setMsg({ ok: true, text });
  }

  if (error) return <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</p>;
  if (!data) return <div className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Memuat…</div>;

  const origin: SettingOrigin = data.s;
  const sum = summary(data);
  const below = target.level === "file" ? "" : " Folder dan file di dalamnya ikut, kecuali yang mengatur sendiri.";

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
      {target.level !== "project" && (
        <div>
          <Segmented
            value={mode}
            onChange={(v) => (v === "inherit" ? inherit() : setMode("own"))}
            options={[
              ["inherit", data.s.own ? "Ikut induk" : `Ikut ${origin.owner ?? "induk"}`],
              ["own", "Atur sendiri"],
            ]}
          />
        </div>
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={cn("rounded-lg px-3 py-2 text-[13px]", msg.ok ? "bg-success/12" : "bg-danger/10 text-danger")}>{msg.text}</p>
      )}
      {busy && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Menyimpan…</div>}

      {mode === "inherit" ? (
        <div className="rounded-xl border border-line bg-canvas p-3.5 text-[13px]">
          <p className="mb-1.5 text-muted">
            {target.label} memakai {WHAT[kind]} milik <b className="text-ink">{origin.owner}</b>:
          </p>
          <p className={cn("flex items-start gap-2 break-all font-medium", sum.ok ? "text-ink" : "text-warning")}>
            {sum.ok ? <CheckCircle2 className="mt-0.5 size-4 flex-none text-success" /> : <CircleDashed className="mt-0.5 size-4 flex-none" />}
            {sum.text}
          </p>
          {kind === "repo" && sum.ok && target.level === "folder" && (
            <p className="mt-2 text-[12px] text-muted">File di folder ini disimpan di repo itu mengikuti susunan foldernya.</p>
          )}
          <p className="mt-3 text-[12px] text-muted">Pilih <b>Atur sendiri</b> untuk memakai {WHAT[kind]} lain khusus {target.label}.{below}</p>
        </div>
      ) : data.kind === "repo" ? (
        <>
          {target.level !== "project" && (
            <p className="rounded-lg bg-warning/15 px-3 py-2 text-[12.5px]">
              {target.level === "folder"
                ? <>Path di repo dihitung dari folder ini: file <code>{target.label.replace(/^folder “|”$/g, "")}/Sub/nama</code> disimpan sebagai <code>&lt;folder skenario&gt;/Sub/nama.qanvas.json</code>.</>
                : <>File ini disimpan langsung di <code>&lt;folder skenario&gt;/nama.qanvas.json</code> di repo ini.</>}
            </p>
          )}
          <RepoSettingsForm
            key={version}
            scope={target.scope}
            label={target.label}
            note={below.trim() || undefined}
            initial={data.s}
            onSaved={() => saved(`Pengaturan repo ${target.label} disimpan.`)}
          />
        </>
      ) : data.kind === "testrail" ? (
        <TestRailPanel key={version} scope={target.scope} onSaved={() => saved(`Pengaturan TestRail ${target.label} disimpan.`)} />
      ) : (
        <ReportFolderPicker
          key={version}
          scope={target.scope}
          value={data.s.archiveDir}
          onSaved={() => saved(`Folder report ${target.label} disimpan.`)}
          description={
            <>
              Report dari run file {target.level === "file" ? "ini" : "di sini"} disimpan langsung ke folder ini.{below}
            </>
          }
        />
      )}
    </div>
  );
}
