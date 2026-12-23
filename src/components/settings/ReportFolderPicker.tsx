"use client";
// Pilih folder report di komputer: dialog native (aplikasi desktop) atau penjelajah folder (mode browser).
// Folder langsung disimpan ke tingkat `scope` (project / folder / file) setelah dipilih.
import { useState, type ReactNode } from "react";
import { ArrowUp, Check, Folder, FolderOpen, FolderSearch, Home, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, type BrowseResult, type ReportSettings } from "@/lib/api";

// Disediakan oleh preload Electron saat berjalan sebagai aplikasi desktop.
type DesktopBridge = { isDesktop?: boolean; pickFolder?: (current?: string) => Promise<string | null> };
const desktop = (): DesktopBridge | undefined =>
  typeof window !== "undefined" ? (window as unknown as { qanvas?: DesktopBridge }).qanvas : undefined;

export function ReportFolderPicker({
  scope,
  value,
  onSaved,
  description,
  highlight,
}: {
  /** tingkat tempat folder disimpan */
  scope: string;
  value: string;
  onSaved: (s: ReportSettings) => void;
  description: ReactNode;
  /** beri bingkai merah (run ditolak karena folder belum ada) */
  highlight?: boolean;
}) {
  const [dir, setDir] = useState(value);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canPick = !!desktop()?.pickFolder;
  const [browsing, setBrowsing] = useState(false);
  const [bInfo, setBInfo] = useState<BrowseResult | null>(null);
  const [bLoading, setBLoading] = useState(false);
  const [bErr, setBErr] = useState<string | null>(null);

  async function save(v: string) {
    setSaving(true);
    setMsg(null);
    try {
      const r = await api.reports.saveConfig(scope, v.trim());
      setDir(r.archiveDir);
      setMsg({ ok: true, text: r.archiveDir ? "Folder report disimpan" : "Folder report dikosongkan" });
      onSaved(r);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function pickNative() {
    const bridge = desktop();
    if (!bridge?.pickFolder) return;
    setPicking(true);
    setMsg(null);
    try {
      const chosen = await bridge.pickFolder(dir || undefined);
      if (chosen) await save(chosen);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setPicking(false);
    }
  }

  async function goBrowse(p: string | undefined, openPanel = false) {
    if (openPanel) setBrowsing(true);
    setBErr(null);
    setBLoading(true);
    try {
      setBInfo(await api.reports.browse(p));
    } catch (e) {
      setBErr((e as Error).message);
    } finally {
      setBLoading(false);
    }
  }

  return (
    <div className={`rounded-xl border bg-canvas p-3.5 ${highlight ? "border-danger/60 ring-2 ring-danger/20" : "border-line"}`}>
      <label className="mb-1 flex items-center gap-2 text-[13px] font-semibold">
        <FolderOpen className="size-4 text-accent" />
        Folder report di komputer
      </label>
      <p className="mb-2 text-[12px] text-muted">{description}</p>
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => (canPick ? pickNative() : goBrowse(dir || undefined, true))} disabled={picking || saving || browsing} title="Pilih folder tujuan">
          {picking ? <Loader2 className="size-4 animate-spin" /> : <FolderSearch className="size-4" />}
          Pilih folder…
        </Button>
        <div className="min-h-9 flex-1 truncate rounded-lg border border-line bg-panel px-2.5 py-1.5 text-sm text-muted" title={dir || undefined}>
          {dir || "Belum ada folder dipilih"}
        </div>
      </div>

      {browsing && (
        <div className="mt-2 rounded-xl border border-accent/40 bg-panel p-2.5">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Button onClick={() => goBrowse(bInfo?.home)} title="Folder home" disabled={bLoading}><Home className="size-3.5" /></Button>
            {bInfo?.roots.map((r) => (
              <Button key={r} onClick={() => goBrowse(r)} disabled={bLoading} title={r}>{r}</Button>
            ))}
            <Button onClick={() => bInfo?.parent && goBrowse(bInfo.parent)} disabled={bLoading || !bInfo?.parent} title="Naik satu tingkat">
              <ArrowUp className="size-3.5" /> Naik
            </Button>
            <span className="ml-1 min-w-0 flex-1 truncate text-[12px] text-muted" title={bInfo?.path}>{bInfo?.path || "…"}</span>
          </div>
          <div className="max-h-52 overflow-auto rounded-lg border border-line bg-canvas">
            {bLoading ? (
              <div className="flex items-center gap-2 p-3 text-[12px] text-muted"><Loader2 className="size-4 animate-spin" /> Memuat…</div>
            ) : bErr ? (
              <p className="p-3 text-[12px] text-danger">{bErr}</p>
            ) : bInfo && bInfo.dirs.length === 0 ? (
              <p className="p-3 text-[12px] text-muted">Tidak ada subfolder di sini. Kamu bisa memilih folder ini dengan tombol di bawah.</p>
            ) : (
              <ul>
                {bInfo?.dirs.map((d) => (
                  <li key={d.path}>
                    <button type="button" onClick={() => goBrowse(d.path)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-accent/10">
                      <Folder className="size-4 flex-none text-accent" />
                      <span className="truncate">{d.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-2 flex items-center justify-end gap-2">
            <Button onClick={() => setBrowsing(false)} disabled={saving}>Batal</Button>
            <Button
              variant="primary"
              onClick={async () => {
                if (!bInfo) return;
                setBrowsing(false);
                await save(bInfo.path);
              }}
              disabled={bLoading || saving || !bInfo}
              title={bInfo?.path}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Pakai folder ini
            </Button>
          </div>
        </div>
      )}
      {msg && <p className={`mt-1.5 text-[12px] ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
