"use client";
// Riwayat Report: daftar semua run project ini yang menghasilkan report, dengan tombol untuk menyimpan
// (menyalin) file report ke folder pilihan di komputer. Folder report berlaku untuk file yang sedang dibuka:
// diatur di project, folder, atau file itu sendiri (klik kanan › Pengaturan di Explorer); di sini diubah
// di tingkat yang mengaturnya.
import { useEffect, useState } from "react";
import { ClipboardCheck, Loader2, Save, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, type ReportRun, type ReportSettings } from "@/lib/api";
import { ReportFolderPicker } from "@/components/settings/ReportFolderPicker";

const STATUS: Record<string, { label: string; cls: string }> = {
  passed: { label: "LULUS", cls: "bg-success/15 text-success" },
  failed: { label: "GAGAL", cls: "bg-danger/15 text-danger" },
  stopped: { label: "DIHENTIKAN", cls: "bg-warning/20 text-warning" },
};

function when(iso: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return "";
  }
}

export function ReportsDialog({
  open,
  onClose,
  project,
  projectName,
  notice,
}: {
  open: boolean;
  onClose: () => void;
  /** tingkat yang sedang dibuka (w:<id file>): folder report yang berlaku untuknya & daftar run project-nya */
  project: string;
  projectName: string;
  /** alasan dialog dibuka otomatis, misal run ditolak karena folder report belum ditentukan */
  notice?: string | null;
}) {
  const [settings, setSettings] = useState<ReportSettings | null>(null);
  const [runs, setRuns] = useState<ReportRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  // folder sudah dipilih setelah dialog dibuka karena run ditolak
  const [fixed, setFixed] = useState(false);
  // hasil/kesalahan simpan per run
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, { ok: boolean; text: string }>>({});

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    api.reports
      .list(project)
      .then((d) => {
        if (!alive) return;
        setSettings(d.settings);
        setRuns(d.runs);
      })
      .catch(() => alive && setLoadErr("Gagal memuat daftar report"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, project]);

  // kirim (ulang) hasil run ke TestRail; key busy/hasil terpisah dari "simpan ke folder"
  async function sendTestRail(id: string) {
    const key = `tr:${id}`;
    setBusy(key);
    setResult((m) => ({ ...m, [key]: undefined as never }));
    try {
      const r = await api.testrail.send(id);
      setRuns((list) => list.map((x) => (x.id === id ? { ...x, testrail: r } : x)));
      const warn = r.notes.find((n) => n.level === "warn");
      setResult((m) => ({ ...m, [key]: { ok: true, text: `Terkirim ke TestRail R${r.runId}${warn ? ` — ${warn.msg}` : ""}` } }));
    } catch (e) {
      setResult((m) => ({ ...m, [key]: { ok: false, text: (e as Error).message } }));
    } finally {
      setBusy(null);
    }
  }

  async function saveRun(id: string) {
    setBusy(id);
    setResult((r) => ({ ...r, [id]: undefined as never }));
    try {
      const r = await api.reports.save(id);
      setRuns((list) => list.map((x) => (x.id === id ? { ...x, dir: r.path, inArchive: true } : x)));
      setResult((m) => ({ ...m, [id]: { ok: true, text: `Tersimpan ke ${r.path} (${r.files.join(", ")})` } }));
    } catch (e) {
      setResult((m) => ({ ...m, [id]: { ok: false, text: (e as Error).message } }));
    } finally {
      setBusy(null);
    }
  }

  const savedDir = settings?.archiveDir || "";
  const canSaveRun = !!savedDir;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          Riwayat Report
          <span className="rounded-full bg-accent/12 px-2 py-px text-[11.5px] font-medium text-accent" title="Project yang sedang dibuka">{projectName}</span>
        </span>
      }
      footer={<Button onClick={onClose}>Tutup</Button>}
    >
      <div className="space-y-4">
        {notice &&
          (fixed ? (
            <p role="status" className="rounded-lg bg-success/12 px-3 py-2 text-[13px]">
              ✓ Folder report sudah ditentukan. Tutup dialog ini lalu tekan ▶ lagi untuk menjalankan workflow.
            </p>
          ) : (
            <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              <b>Run belum dijalankan.</b> {notice}
            </p>
          ))}
        {loadErr && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{loadErr}</p>}
        {settings && (
          <ReportFolderPicker
            key={settings.ownerScope}
            scope={settings.ownerScope || project}
            value={settings.archiveDir}
            highlight={!!notice && !fixed}
            onSaved={(r) => {
              setSettings(r);
              if (r.archiveDir) setFixed(true);
            }}
            description={
              <>
                Report file ini disimpan langsung ke folder ini (bukan di folder app). Folder ini milik <b>{settings.owner || projectName}</b>
                {settings.ownerLevel !== "file" && <>, jadi berlaku juga untuk file lain di dalamnya yang tidak mengatur sendiri</>}. Untuk
                memakai folder lain di subproject atau file tertentu: klik kanan di Explorer › <b>Pengaturan…</b>
              </>
            }
          />
        )}

        {loading ? (
          <div className="flex items-center gap-2 px-1 py-6 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" /> Memuat…
          </div>
        ) : runs.length === 0 ? (
          <p className="px-1 py-6 text-center text-sm text-muted">Belum ada run yang menghasilkan report.</p>
        ) : (
          <ul className="space-y-2">
            {runs.map((r) => {
              const st = STATUS[r.status] || { label: r.status.toUpperCase(), cls: "bg-ink/10 text-muted" };
              const res = result[r.id];
              return (
                <li key={r.id} className="rounded-xl border border-line bg-panel p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-px text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
                    <b className="truncate font-display text-sm">{r.workflowName}</b>
                    <span className="text-[12px] text-muted">{when(r.finishedAt || r.startedAt)}</span>
                    <div className="ml-auto flex items-center gap-1.5">
                      {r.files.map((f) => (
                        <a
                          key={f}
                          href={`/api/reports/${r.id}/file/${encodeURIComponent(f)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] hover:bg-canvas"
                          title={`Buka ${f}`}
                        >
                          <FileText className="size-3.5" />
                          {f.split(".").pop()?.toUpperCase()}
                          <ExternalLink className="size-3 text-muted" />
                        </a>
                      ))}
                      {r.inArchive ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-success/15 px-2 py-1 text-[12px] font-medium text-success" title={r.dir || "Tersimpan di folder tujuan"}>
                          <Save className="size-3.5" />
                          Di folder tujuan
                        </span>
                      ) : (
                        <Button variant="primary" onClick={() => saveRun(r.id)} disabled={busy === r.id || !canSaveRun} title={canSaveRun ? "Salin report ke folder tujuan" : "Atur folder tujuan dulu"}>
                          {busy === r.id ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                          Simpan ke folder
                        </Button>
                      )}
                    </div>
                  </div>
                  {r.inArchive && r.dir && <p className="mt-1 break-all text-[11.5px] text-muted">📁 {r.dir}</p>}
                  {res && <p className={`mt-1.5 break-all text-[12px] ${res.ok ? "text-success" : "text-danger"}`}>{res.text}</p>}
                  {r.testrailCases.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[12px]">
                      <ClipboardCheck className="size-3.5 text-accent" />
                      <span className="text-muted">TestRail {r.testrailCases.map((c) => `C${c}`).join(", ")}:</span>
                      {r.testrail ? (
                        <a href={r.testrail.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent">
                          terkirim ke R{r.testrail.runId} ({r.testrail.status === "passed" ? "LULUS" : "GAGAL"}) <ExternalLink className="size-3" />
                        </a>
                      ) : (
                        <span className="text-warning">belum terkirim</span>
                      )}
                      {r.status !== "stopped" && (
                        <Button size="sm" className="ml-auto" onClick={() => sendTestRail(r.id)} disabled={busy === `tr:${r.id}`}>
                          {busy === `tr:${r.id}` && <Loader2 className="size-3.5 animate-spin" />}
                          {r.testrail ? "Kirim ulang" : "Kirim ke TestRail"}
                        </Button>
                      )}
                    </div>
                  )}
                  {result[`tr:${r.id}`] && (
                    <p className={`mt-1 break-all text-[12px] ${result[`tr:${r.id}`].ok ? "text-success" : "text-danger"}`}>{result[`tr:${r.id}`].text}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!savedDir && !loading && (
          <p className="text-[12px] text-warning">Folder tujuan belum diatur — workflow yang punya kartu Generate Report baru bisa dijalankan setelah folder dipilih.</p>
        )}
      </div>
    </Dialog>
  );
}
