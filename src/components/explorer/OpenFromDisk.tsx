"use client";
// "Buka folder…" / "Buka file…" dari komputer. Aplikasi desktop memakai dialog bawaan macOS / Windows;
// di browser memakai penjelajah folder ini (klik untuk masuk folder, pilih folder atau file alur).
import { useEffect, useState } from "react";
import { ArrowUp, Check, File as FileOther, FileJson, Folder, FolderPlus, Home, Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, type BrowseResult } from "@/lib/api";
import { isQanvasFileName, notQanvasFileMessage } from "@/shared/qanvas-file";

type DesktopBridge = {
  pickFolder?: (current?: string, title?: string) => Promise<string | null>;
  pickFile?: (current?: string) => Promise<string | null>;
};
const desktop = (): DesktopBridge | undefined =>
  typeof window !== "undefined" ? (window as unknown as { qanvas?: DesktopBridge }).qanvas : undefined;

export type OpenMode = "folder" | "file";

/** Dialog bawaan aplikasi desktop; undefined = tidak tersedia (mode browser), null = dibatalkan. */
export async function pickNative(mode: OpenMode): Promise<string | null | undefined> {
  const b = desktop();
  if (mode === "folder" && b?.pickFolder) return b.pickFolder(undefined, "Buka folder sebagai project QAnvas");
  if (mode === "file" && b?.pickFile) return b.pickFile();
  return undefined;
}

type Listing = BrowseResult & { files: { name: string; path: string }[] };

export function OpenFromDiskDialog({
  mode,
  onPick,
  onClose,
}: {
  mode: OpenMode;
  /** buka path ini; kembalikan pesan kesalahan (dialog tetap terbuka) atau null kalau berhasil */
  onPick: (path: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [picking, setPicking] = useState(false);
  async function pick(p: string, name?: string) {
    // hanya file .qanvas.json yang bisa dibuka
    if (mode === "file" && name !== undefined && !isQanvasFileName(name)) return setError(notQanvasFileMessage(name));
    setError("");
    setPicking(true);
    try {
      const err = await onPick(p);
      if (err) setError(err);
    } finally {
      setPicking(false);
    }
  }
  const [info, setInfo] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState<string | null>(null);

  async function go(p?: string) {
    setLoading(true);
    setError("");
    try {
      setInfo(await api.disk.browse(p));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- isi awal: folder home
    go();
  }, []);

  async function mkdir() {
    if (!info || !newName?.trim()) return setNewName(null);
    try {
      const r = await api.disk.mkdir(info.path, newName.trim());
      setNewName(null);
      await go(r.path);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const alur = (info?.files ?? []).filter((f) => f.name.toLowerCase().endsWith(".qanvas.json"));
  const title = mode === "folder" ? "Buka folder sebagai project" : "Buka file alur";
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          {mode === "folder" && (
            <Button variant="primary" disabled={!info || loading || picking} onClick={() => info && pick(info.path)} title={info?.path}>
              {picking ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Buka folder ini
            </Button>
          )}
        </>
      }
    >
      <div className="flex min-h-0 flex-col gap-2">
        <p className="text-[12.5px] text-muted">
          {mode === "folder"
            ? "Masuk ke folder yang berisi file alur (*.qanvas.json), atau folder kosong untuk project baru, lalu tekan Buka folder ini. Folder yang berisi file lain tanpa satu pun .qanvas.json tidak bisa dibuka. Perubahan di QAnvas langsung disimpan ke file di folder itu, termasuk password & nilai rahasia."
            : "Klik file alur QAnvas (*.qanvas.json) untuk membukanya; file berformat lain tidak bisa dibuka. Perubahan langsung disimpan ke file itu."}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button onClick={() => go(info?.home)} title="Folder home" disabled={loading}><Home className="size-3.5" /></Button>
          {info?.roots.map((r) => (
            <Button key={r} onClick={() => go(r)} disabled={loading} title={r}>{r}</Button>
          ))}
          <Button onClick={() => info?.parent && go(info.parent)} disabled={loading || !info?.parent} title="Naik satu tingkat">
            <ArrowUp className="size-3.5" /> Naik
          </Button>
          <Button onClick={() => setNewName("")} disabled={loading || !info} title="Buat folder baru di sini">
            <FolderPlus className="size-3.5" /> Folder baru
          </Button>
          <span className="ml-1 min-w-0 flex-1 truncate text-[12px] text-muted" title={info?.path}>{info?.path || "…"}</span>
        </div>
        {newName !== null && (
          <div className="flex gap-2">
            <Input
              autoFocus
              value={newName}
              placeholder="Nama folder baru"
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") mkdir();
                if (e.key === "Escape") setNewName(null);
              }}
            />
            <Button variant="primary" onClick={mkdir}>Buat</Button>
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{error}</p>}
        <div className="max-h-80 min-h-40 overflow-auto rounded-lg border border-line bg-canvas">
          {loading ? (
            <div className="flex items-center gap-2 p-3 text-[12px] text-muted"><Loader2 className="size-4 animate-spin" /> Memuat…</div>
          ) : (
            <ul>
              {info?.dirs.map((d) => (
                <li key={d.path}>
                  <button type="button" onClick={() => go(d.path)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-accent/10">
                    <Folder className="size-4 flex-none text-warning" />
                    <span className="truncate">{d.name}</span>
                  </button>
                </li>
              ))}
              {(info?.files ?? []).map((f) => {
                const ok = isQanvasFileName(f.name);
                return (
                  <li key={f.path}>
                    <button
                      type="button"
                      disabled={mode === "folder" || picking}
                      onClick={() => pick(f.path, f.name)}
                      title={ok ? f.path : `${f.name} — bukan file .qanvas.json`}
                      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-accent/10 disabled:cursor-default disabled:hover:bg-transparent ${ok ? "" : "text-muted"}`}
                    >
                      {ok ? <FileJson className="size-4 flex-none text-accent" /> : <FileOther className="size-4 flex-none opacity-60" />}
                      <span className="truncate">{f.name}</span>
                    </button>
                  </li>
                );
              })}
              {info && !info.dirs.length && !info.files.length && (
                <li className="p-3 text-[12px] text-muted">Folder ini kosong.</li>
              )}
            </ul>
          )}
        </div>
        {mode === "folder" && info && <p className="text-[12px] text-muted">{alur.length} file alur langsung di folder ini; file alur di subfolder juga ikut dibuka.</p>}
      </div>
    </Dialog>
  );
}
