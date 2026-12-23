"use client";
// Panel Repository: skenario bersama di GitLab atau GitHub sebagai satu sumber kebenaran.
// Branch resmi (main) = skenario yang sudah disetujui. Tim QA cukup memakai tombol di sini:
// lihat status tiap workflow, ambil versi resmi terbaru, dan ajukan perubahan (Merge Request / Pull Request untuk direview).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ExternalLink, GitPullRequestArrow, Loader2, RefreshCw, Search, Settings2, Undo2 } from "lucide-react";
import { revertChange, type RevertOp } from "@/shared/repo-revert";
import type { Workflow } from "@/shared/types";
import { DiffView } from "./DiffView";
import type { RepoDocument } from "@/shared/repo-content";
import type { RepoProposal } from "@/lib/api";
import { api } from "@/lib/api";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field, Row } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { repoTerms, type RepoTerms } from "@/shared/repo-terms";
import { useEditor } from "@/stores/editor";
import type { RepoItem, RepoSettings, RepoState } from "@/shared/types";

const STATE: Record<RepoState, { label: string; tone: string; hint: string }> = {
  official: { label: "Sama dengan versi resmi", tone: "bg-success/15 text-success", hint: "Isinya persis versi yang sudah disetujui." },
  behind: { label: "Ada versi resmi lebih baru", tone: "bg-warning/20 text-[#8a6500] dark:text-warning", hint: "Seseorang sudah mengubah skenario ini dan disetujui. Ambil supaya Anda memakai versi terbaru." },
  changed: { label: "Perubahan belum diajukan", tone: "bg-accent/12 text-accent", hint: "Anda mengubah skenario ini. Ajukan supaya direview dan jadi versi resmi." },
  diverged: { label: "Versi resmi juga berubah", tone: "bg-danger/12 text-danger", hint: "Anda dan orang lain sama-sama mengubahnya. Ambil versi resmi (perubahan Anda disimpan sebagai salinan), lalu terapkan lagi." },
  review: { label: "Menunggu review", tone: "bg-accent/12 text-accent", hint: "Perubahan Anda sedang direview. Setelah disetujui dan digabung, statusnya jadi resmi." },
  new: { label: "Belum di repo", tone: "bg-line/70 text-muted", hint: "Workflow ini hanya ada di laptop Anda." },
  "conflict-name": { label: "Nama sama dengan skenario resmi", tone: "bg-danger/12 text-danger", hint: "Sudah ada skenario resmi dengan nama ini, tapi isinya berbeda. Ambil versi resmi, atau ganti nama kalau memang skenario lain." },
  "remote-only": { label: "Hanya di repo", tone: "bg-line/70 text-muted", hint: "Skenario resmi yang belum ada di laptop ini." },
};
const ORDER: RepoState[] = ["diverged", "conflict-name", "behind", "changed", "review", "new", "remote-only", "official"];

type View =
  | { kind: "list" }
  | { kind: "settings" }
  | { kind: "proposals" }
  | {
      kind: "diff";
      back: "list" | "proposals";
      heading: React.ReactNode;
      before: RepoDocument | null;
      after: RepoDocument | null;
      beforeLabel: string;
      afterLabel: string;
      item?: RepoItem;
      mrUrl?: string;
    }
  | { kind: "submit"; item: RepoItem; changes: string[] }
  | { kind: "pull"; item: RepoItem; changes: string[] };

export function RepositoryDialog({
  open,
  onClose,
  flush,
  project: projectId,
  projectName,
}: {
  open: boolean;
  onClose: () => void;
  flush: () => Promise<void>;
  /** tingkat yang sedang dibuka (w:<id file>): repo yang dipakai = yang berlaku untuknya (project, folder, atau file) */
  project: string;
  projectName: string;
}) {
  const router = useRouter();
  const currentId = useEditor((s) => s.workflow.id);
  const log = useEditor((s) => s.log);
  const [view, setView] = useState<View>({ kind: "list" });
  const [settings, setSettings] = useState<RepoSettings | null>(null);
  const [project, setProject] = useState<{ name: string; url: string } | null>(null);
  const [items, setItems] = useState<RepoItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ text: string; url?: string; open?: string } | null>(null);
  const [query, setQuery] = useState("");
  const [proposals, setProposals] = useState<RepoProposal[] | null>(null);
  const t = repoTerms(settings?.provider);
  const [proposalError, setProposalError] = useState("");
  /** isi workflow sebelum tiap "Kembalikan", untuk Batalkan */
  const [undoStack, setUndoStack] = useState<{ id: string; wf: Workflow }[]>([]);
  const [reverting, setReverting] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "repo" | "local">("all");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await flush();
      const s = await api.repo.settings(projectId);
      setSettings(s);
      if (!s.configured) {
        setView({ kind: "settings" });
        setItems(null);
        return;
      }
      const [st, pr] = await Promise.all([
        api.repo.status(projectId),
        api.repo.proposals(projectId).catch((e: Error) => {
          setProposalError(e.message);
          return null;
        }),
      ]);
      setProject(st.project);
      setItems(st.items);
      if (pr) {
        setProposals(pr.items);
        setProposalError("");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [flush, projectId]);

  // dipasang setiap kali panel dibuka (lihat Toolbar), jadi status selalu diperiksa ulang
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat data dari server saat panel dibuka
    refresh();
  }, [refresh]);

  /** setelah isi workflow yang sedang dibuka diganti dari repo: muat ulang editor */
  function afterChange(id: string | undefined, message: string) {
    if (!id || id !== currentId) return;
    // pesan ditampilkan lagi di log setelah halaman dimuat ulang (lihat Toolbar)
    try {
      sessionStorage.setItem("qa-repo-notice", message);
    } catch {}
    window.location.reload();
  }

  async function act(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError("");
    try {
      await flush();
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const pull = (item: RepoItem, opts: { force?: boolean; keepCopy?: boolean } = {}) =>
    act(`pull:${item.path}`, async () => {
      // skenario yang baru diambil masuk ke project yang sedang dibuka
      const r = await api.repo.pull({ id: item.id ?? undefined, path: item.id ? undefined : item.path, project: projectId, ...opts });
      if (r.needConfirm) {
        setView({ kind: "pull", item, changes: r.changes || [] });
        return;
      }
      const text = `“${item.name}” sekarang versi resmi ${r.versionLabel}.${r.copy ? ` Perubahan Anda disimpan sebagai workflow “${item.name} (draft saya)”.` : ""}`;
      log("ok", text);
      setView({ kind: "list" });
      setNotice({ text, open: r.copy ? r.copy : r.workflow !== currentId ? r.workflow : undefined });
      afterChange(r.workflow, text);
      await refresh();
    });

  const openSubmit = (item: RepoItem) =>
    act(`diff:${item.path}`, async () => {
      const d = await api.repo.diff(item.id!);
      setView({ kind: "submit", item, changes: d.mine });
    });

  const openDiff = (item: RepoItem) =>
    act(`diff:${item.path}`, async () => {
      const d = await api.repo.diff(item.id!);
      setUndoStack([]);
      setView({
        kind: "diff",
        back: "list",
        item,
        heading: <><b>{item.name}</b> <span className="font-mono text-xs text-muted">{d.path}</span></>,
        before: d.before,
        after: d.after,
        beforeLabel: d.before ? `Versi resmi${d.officialLabel ? ` ${d.officialLabel.split(" · ")[0]}` : ""}` : "Belum ada di versi resmi",
        afterLabel: "Di laptop ini",
      });
    });

  /** simpan isi workflow (yang sedang dibuka lewat editor supaya tampilan ikut berubah; lainnya langsung ke server) */
  async function writeWorkflow(id: string, wf: Workflow) {
    if (id === currentId) {
      useEditor.getState().patchWorkflow(() => wf);
      await flush();
    } else {
      await api.saveWorkflow(wf);
    }
  }

  async function readWorkflow(id: string) {
    await flush();
    return id === currentId ? useEditor.getState().workflow : await api.getWorkflow(id);
  }

  async function reloadDiff(item: RepoItem) {
    const d = await api.repo.diff(item.id!);
    setView((v) => (v.kind === "diff" && v.item?.id === item.id ? { ...v, before: d.before, after: d.after } : v));
  }

  /** Kembalikan satu perubahan di workflow lokal ke isi versi resmi. */
  async function revert(item: RepoItem, official: RepoDocument | null, op: RevertOp) {
    setReverting(JSON.stringify(op));
    setError("");
    try {
      const wf = await readWorkflow(item.id!);
      const next = revertChange(wf, official, op);
      await writeWorkflow(item.id!, next);
      setUndoStack((u) => [...u, { id: item.id!, wf }]);
      await reloadDiff(item);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReverting(null);
    }
  }

  async function undoRevert(item: RepoItem) {
    const last = undoStack.at(-1);
    if (!last) return;
    setReverting("undo");
    try {
      await flush();
      await writeWorkflow(last.id, last.wf);
      setUndoStack((u) => u.slice(0, -1));
      await reloadDiff(item);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReverting(null);
    }
  }

  const openProposal = (mr: RepoProposal, path: string) =>
    act(`mr:${mr.iid}:${path}`, async () => {
      const d = await api.repo.proposal(projectId, mr.iid, path);
      setView({
        kind: "diff",
        back: "proposals",
        mrUrl: d.url,
        heading: (
          <>
            <b>{t.ref(d.iid)} {d.title}</b> <span className="text-xs text-muted">oleh {d.author} · <span className="font-mono">{path}</span></span>
          </>
        ),
        before: d.before,
        after: d.after,
        beforeLabel: d.before ? `Versi resmi${d.officialLabel ? ` ${d.officialLabel.split(" · ")[0]}` : ""}` : "Belum ada di versi resmi",
        afterLabel: `Diajukan di ${t.ref(d.iid)}`,
      });
    });

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || [])
      .filter((i) => filter === "all" || (filter === "local") === (i.state === "new"))
      .filter((i) => !q || i.name.toLowerCase().includes(q) || i.path.toLowerCase().includes(q))
      .sort((a, b) => (a.id === currentId ? -1 : b.id === currentId ? 1 : ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name)));
  }, [items, query, currentId, filter]);

  // beberapa workflow lokal yang belum di repo dengan nama sama → nama file di repo sama
  const sameName = useMemo(() => {
    const c = new Map<string, number>();
    for (const i of items || []) if (i.state === "new") c.set(i.path, (c.get(i.path) || 0) + 1);
    return c;
  }, [items]);

  const counts = useMemo(() => {
    const c: Partial<Record<RepoState, number>> = {};
    for (const i of items || []) c[i.state] = (c[i.state] || 0) + 1;
    return c;
  }, [items]);

  const title = (
    <span className="flex items-center gap-2">
      Repository
      <span className="rounded-full bg-accent/12 px-2 py-px text-[11.5px] font-medium text-accent" title="Pengaturan repo yang berlaku untuk file ini diatur di sini">
        {settings?.owner && settings.ownerLevel !== "project" ? settings.owner : projectName}
      </span>
      {project && (
        <a href={project.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-normal text-muted hover:text-accent">
          {project.name} · {settings?.branch}
          <ExternalLink className="size-3" />
        </a>
      )}
    </span>
  );

  return (
    <Dialog open={open} onClose={onClose} title={title} wide>
      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</p>}
      {notice && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-success/12 px-3 py-2 text-[13px] text-ink">
          <span className="flex-1">{notice.text}</span>
          {notice.url && (
            <a className="inline-flex items-center gap-1 font-medium text-accent" href={notice.url} target="_blank" rel="noreferrer">
              Buka {t.mr} <ExternalLink className="size-3.5" />
            </a>
          )}
          {notice.open && (
            <Button size="sm" onClick={() => router.push(`/workflows/${notice.open}`)}>Buka workflow</Button>
          )}
        </p>
      )}

      {view.kind === "settings" && (
        <RepoSettingsForm
          scope={settings?.ownerScope || projectId}
          label={settings?.owner || `project “${projectName}”`}
          note={settings?.ownerLevel && settings.ownerLevel !== "file" ? "File lain di dalamnya yang tidak mengatur sendiri ikut memakai repo ini." : undefined}
          initial={settings}
          onSaved={() => {
            setView({ kind: "list" });
            refresh();
          }}
          onCancel={settings?.configured ? () => setView({ kind: "list" }) : undefined}
        />
      )}

      {view.kind === "list" && (
        <>
          <Tabs
            value="list"
            onChange={(k) => setView({ kind: k })}
            counts={{ list: items?.length ?? 0, proposals: proposals?.length ?? 0 }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" />
              <Input className="pl-8" placeholder="Cari skenario…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari skenario" />
            </label>
            <div className="shrink-0">
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                ["all", "Semua"],
                ["repo", `Di repo (${(items || []).filter((i) => i.state !== "new").length})`],
                ["local", `Hanya lokal (${counts.new || 0})`],
              ]}
            />
            </div>
            <Button onClick={refresh} disabled={loading} title={`Periksa lagi ke ${t.name}`}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Periksa
            </Button>
            <Button onClick={() => setView({ kind: "settings" })} title="Penyedia, alamat, repo, dan token">
              <Settings2 className="size-4" />
              Pengaturan
            </Button>
          </div>
          {items && (
            <p className="text-xs text-muted">
              {items.length} skenario ·{" "}
              {ORDER.filter((s) => counts[s]).map((s, i) => (
                <span key={s}>{i ? " · " : ""}{counts[s]} {STATE[s].label.toLowerCase()}</span>
              ))}
            </p>
          )}
          <div className="-mx-1 min-h-40 overflow-y-auto px-1">
            {!items && loading && <p className="py-10 text-center text-muted"><Loader2 className="mx-auto mb-2 size-5 animate-spin" />Memeriksa repo…</p>}
            {items && !shown.length && <p className="py-10 text-center text-muted">{query ? "Tidak ada yang cocok." : "Belum ada workflow."}</p>}
            <ul className="flex flex-col gap-2">
              {shown.map((item) => (
                <RepoRow
                  key={item.id || item.path}
                  item={item}
                  t={t}
                  current={item.id === currentId}
                  duplicates={item.state === "new" ? (sameName.get(item.path) || 1) - 1 : 0}
                  busy={busy}
                  onPull={() => pull(item)}
                  onSubmit={() => openSubmit(item)}
                  onDiff={() => openDiff(item)}
                  onOpen={item.id && item.id !== currentId ? () => router.push(`/workflows/${item.id}`) : undefined}
                />
              ))}
            </ul>
          </div>
          <p className="text-xs text-muted">
            Versi resmi = isi branch <b>{settings?.branch || "main"}</b>. Perubahan baru jadi resmi setelah {t.mr}-nya disetujui dan digabung di {t.name}.
            Password, token, dan nilai variabel rahasia tidak pernah dikirim ke repo.
          </p>
        </>
      )}

      {view.kind === "proposals" && (
        <>
          <Tabs
            value="proposals"
            onChange={(k) => setView({ kind: k })}
            counts={{ list: items?.length ?? 0, proposals: proposals?.length ?? 0 }}
          />
          <div className="flex items-center gap-2">
            <p className="flex-1 text-[13px] text-muted">
              Perubahan yang sedang diajukan ke branch <b>{settings?.branch || "main"}</b> oleh siapa pun. Bandingkan kartu per kartu sebelum menyetujuinya di {t.name}.
            </p>
            <Button onClick={refresh} disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Periksa
            </Button>
          </div>
          {proposalError && <p className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{proposalError}</p>}
          <div className="-mx-1 min-h-40 overflow-y-auto px-1">
            {proposals && !proposals.length && <p className="py-10 text-center text-muted">Tidak ada pengajuan yang menunggu review.</p>}
            <ul className="flex flex-col gap-2">
              {(proposals || []).map((mr) => (
                <li key={mr.iid} className="rounded-lg border border-line px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <strong className="text-[13.5px]">{t.ref(mr.iid)} {mr.title}</strong>
                    {mr.draft && <span className="rounded-full bg-line/70 px-2 py-0.5 text-[11.5px] text-muted">draft</span>}
                    <span className="text-xs text-muted">oleh {mr.author}{mr.updatedAt ? ` · ${new Date(mr.updatedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}` : ""}</span>
                    <a href={mr.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
                      Buka di {t.name} <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {mr.files.map((f) => (
                      <li key={f.path} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                        <span className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${f.status === "added" ? "bg-success/15 text-success" : f.status === "removed" ? "bg-danger/12 text-danger" : "bg-warning/25 text-[#8a6500] dark:text-warning"}`}>
                          {f.status === "added" ? "skenario baru" : f.status === "removed" ? "dihapus" : f.status === "renamed" ? "ganti nama" : "diubah"}
                        </span>
                        <span className="font-mono text-[12px]">{f.path}</span>
                        <Button size="sm" className="ml-auto" disabled={!!busy} onClick={() => openProposal(mr, f.path)}>
                          {busy === `mr:${mr.iid}:${f.path}` && <Loader2 className="size-3.5 animate-spin" />}
                          Lihat perbedaan
                        </Button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {view.kind === "diff" && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setView({ kind: view.back });
                // status daftar bisa berubah setelah Kembalikan
                if (view.back === "list" && undoStack.length) refresh();
              }}
            >
              ← Kembali
            </Button>
            <span className="min-w-0 flex-1">{view.heading}</span>
            {view.item && undoStack.some((u) => u.id === view.item!.id) && (
              <Button size="sm" disabled={!!reverting} onClick={() => undoRevert(view.item!)} title="Batalkan Kembalikan terakhir">
                {reverting === "undo" ? <Loader2 className="size-3.5 animate-spin" /> : <Undo2 className="size-3.5 -scale-x-100" />}
                Batalkan ({undoStack.filter((u) => u.id === view.item!.id).length})
              </Button>
            )}
            {view.mrUrl && (
              <a href={view.mrUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 font-medium hover:bg-canvas">
                Setujui di {t.name} <ExternalLink className="size-3.5" />
              </a>
            )}
            {view.item && ["behind", "diverged", "conflict-name"].includes(view.item.state) && (
              <Button size="sm" variant="primary" disabled={!!busy} onClick={() => pull(view.item!)}><ArrowDownToLine className="size-3.5" />Ambil versi terbaru</Button>
            )}
            {view.item?.id && (["changed", "new"].includes(view.item.state) || (view.item.state === "review" && view.item.mrHasNewChanges)) && (
              <Button size="sm" variant="primary" disabled={!!busy} onClick={() => openSubmit(view.item!)}><GitPullRequestArrow className="size-3.5" />Ajukan perubahan</Button>
            )}
          </div>
          <DiffView
            before={view.before}
            after={view.after}
            beforeLabel={view.beforeLabel}
            afterLabel={view.afterLabel}
            busy={reverting}
            onRevert={view.item?.id && view.before ? (op) => revert(view.item!, view.before, op) : undefined}
          />
        </>
      )}

      {view.kind === "submit" && (
        <SubmitForm
          item={view.item}
          t={t}
          changes={view.changes}
          busy={busy === "submit"}
          onCancel={() => setView({ kind: "list" })}
          onSubmit={(title, note) =>
            act("submit", async () => {
              const r = await api.repo.submit({ id: view.item.id!, title, note });
              setView({ kind: "list" });
              if (r.nothing) setNotice({ text: r.message || "Tidak ada yang perlu diajukan." });
              else {
                const text = r.updated
                  ? `Perubahan terbaru dikirim ke ${t.mr} ${t.ref(r.mr!.iid)}.`
                  : `${t.mr} ${t.ref(r.mr!.iid)} dibuat. Minta rekan Anda mereview dan menyetujuinya di ${t.name}.`;
                setNotice({ text, url: r.mr!.url });
                log("ok", `“${view.item.name}” diajukan: ${r.mr!.url}`);
              }
              await refresh();
            })
          }
        />
      )}

      {view.kind === "pull" && (
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <p className="text-[13px]">
            <b>{view.item.name}</b> punya perubahan yang belum diajukan. Kalau versi resmi diambil, isinya diganti:
          </p>
          <ChangeList title="" items={view.changes} empty="(tidak ada perbedaan isi)" />
          <p className="text-xs text-muted">Password dan nilai variabel rahasia di laptop ini tetap dipakai.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setView({ kind: "list" })}>Batal</Button>
            <Button variant="danger" disabled={!!busy} onClick={() => pull(view.item, { force: true })}>Buang perubahan saya</Button>
            <Button variant="primary" disabled={!!busy} onClick={() => pull(view.item, { keepCopy: true })}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />}
              Ambil &amp; simpan perubahan saya sebagai salinan
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function RepoRow({ item, t, current, duplicates, busy, onPull, onSubmit, onDiff, onOpen }: {
  item: RepoItem;
  t: RepoTerms;
  current: boolean;
  duplicates: number;
  busy: string | null;
  onPull: () => void;
  onSubmit: () => void;
  onDiff: () => void;
  onOpen?: () => void;
}) {
  const st = STATE[item.state];
  const pulling = busy === `pull:${item.path}`;
  const diffing = busy === `diff:${item.path}`;
  const spin = <Loader2 className="size-3.5 animate-spin" />;
  const canSubmit = item.id && (["changed", "new"].includes(item.state) || (item.state === "review" && item.mrHasNewChanges));
  const canPull = ["behind", "diverged", "conflict-name", "remote-only"].includes(item.state);
  return (
    <li className={`rounded-lg border px-3 py-2.5 ${current ? "border-accent/60 bg-accent/5" : "border-line"}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <strong className="text-[13.5px]">{item.name}</strong>
        {current && <span className="text-[11px] font-medium text-accent">(sedang dibuka)</span>}
        <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${st.tone}`} title={st.hint}>
          {item.state === "review" && item.mr ? `${st.label} · ${t.ref(item.mr.iid)}` : st.label}
        </span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          {canPull && (
            <Button size="sm" variant="primary" disabled={!!busy} onClick={onPull}>
              {pulling ? spin : <ArrowDownToLine className="size-3.5" />}
              {item.state === "remote-only" ? "Ambil" : "Ambil versi terbaru"}
            </Button>
          )}
          {canSubmit && (
            <Button size="sm" variant="primary" disabled={!!busy} onClick={onSubmit}>
              {diffing ? spin : <GitPullRequestArrow className="size-3.5" />}
              {item.state === "review" ? "Kirim perubahan terbaru" : item.state === "new" ? "Ajukan ke repo" : "Ajukan perubahan"}
            </Button>
          )}
          {item.id && !["official", "remote-only", "new"].includes(item.state) && (
            <Button size="sm" disabled={!!busy} onClick={onDiff}>Lihat perbedaan</Button>
          )}
          {item.mr?.url && item.state === "review" && (
            <a href={item.mr.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[13px] font-medium hover:bg-canvas">
              Buka {t.short} <ExternalLink className="size-3.5" />
            </a>
          )}
          {onOpen && <Button size="sm" variant="ghost" onClick={onOpen}>Buka</Button>}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
        {item.versionLabel ? <span>Versi resmi {item.versionLabel}</span> : <span>{st.hint}</span>}
        <span className="font-mono text-[11px]">{item.path}</span>
      </div>
      {item.mrClosed && item.state !== "review" && (
        <p className="mt-1 text-xs text-danger">Pengajuan terakhir ({t.ref(item.mr?.iid ?? "")}) ditutup tanpa digabung. Perbaiki lalu ajukan lagi, atau ambil versi resmi.</p>
      )}
      {duplicates > 0 && (
        <p className="mt-1 text-xs text-[#8a6500] dark:text-warning">
          Ada {duplicates} workflow lain di laptop ini dengan nama yang sama. Di repo nama skenario harus unik: ganti nama dulu kalau isinya berbeda.
        </p>
      )}
      {item.state === "review" && item.mrHasNewChanges && (
        <p className="mt-1 text-xs text-accent">Ada perubahan setelah diajukan yang belum dikirim ke {t.mr}.</p>
      )}
      {item.state !== "official" && item.state !== "remote-only" && item.state !== "new" && item.versionLabel && (
        <p className="mt-0.5 text-xs text-muted">{st.hint}</p>
      )}
    </li>
  );
}

function ChangeList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <section>
      {title && <h3 className="mb-1.5 text-[12.5px] font-medium text-muted">{title}</h3>}
      {items.length ? (
        <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border border-line bg-canvas px-3 py-2 text-[12.5px]">
          {items.map((c, i) => <li key={i} className="list-disc ml-4">{c}</li>)}
        </ul>
      ) : (
        <p className="text-[12.5px] text-muted">{empty}</p>
      )}
    </section>
  );
}

function SubmitForm({ item, t, changes, busy, onCancel, onSubmit }: {
  item: RepoItem;
  t: RepoTerms;
  changes: string[];
  busy: boolean;
  onCancel: () => void;
  onSubmit: (title: string, note: string) => void;
}) {
  const isNew = item.state === "new";
  const update = item.state === "review";
  const [title, setTitle] = useState(isNew ? `Tambah skenario: ${item.name}` : `Ubah skenario: ${item.name}`);
  const [note, setNote] = useState("");
  return (
    <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
      <p className="mb-2 text-[13px]">
        {update
          ? <>Perubahan terbaru dikirim ke {t.mr} <b>{t.ref(item.mr?.iid ?? "")}</b> yang sedang direview.</>
          : <>Perubahan dikirim sebagai <b>{t.mr}</b>. Skenario jadi versi resmi setelah rekan Anda menyetujui dan menggabungkannya di {t.name}.</>}
      </p>
      <Field label={update ? "Pesan perubahan" : "Judul pengajuan"}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {!update && (
        <Field label="Catatan untuk reviewer (opsional)" hint="Misal alasan perubahan atau nomor tiket.">
          <Textarea className="min-h-16" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      <ChangeList title="Yang berubah" items={changes} empty="Tidak ada perubahan." />
      <p className="mt-2 text-xs text-muted">Password, token, dan nilai variabel rahasia tidak ikut dikirim.</p>
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onCancel}>Batal</Button>
        <Button variant="primary" disabled={busy || !title.trim()} onClick={() => onSubmit(title.trim(), note.trim())}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <GitPullRequestArrow className="size-4" />}
          {update ? "Kirim" : "Ajukan"}
        </Button>
      </div>
    </div>
  );
}

const PROVIDER_TEXT = {
  gitlab: {
    intro: "Hubungkan QAnvas ke project GitLab tim supaya semua orang memakai skenario yang sama. Branch resmi berisi skenario yang sudah disetujui; perubahan diajukan lewat Merge Request.",
    urlHint: "Alamat GitLab kantor, misal https://gitlab.kantor.co.id, atau https://gitlab.com",
    urlPlaceholder: "https://gitlab.kantor.co.id",
    projectLabel: "Project",
    projectHint: "Path project seperti di alamatnya, misal qa/skenario-transfer",
    projectPlaceholder: "grup/nama-project",
    tokenHint: "Buat di GitLab: Preferences → Access Tokens, scope “api”.",
  },
  github: {
    intro: "Hubungkan QAnvas ke repo GitHub tim supaya semua orang memakai skenario yang sama. Branch resmi berisi skenario yang sudah disetujui; perubahan diajukan lewat Pull Request.",
    urlHint: "https://github.com, atau alamat GitHub Enterprise kantor, misal https://github.kantor.co.id",
    urlPlaceholder: "https://github.com",
    projectLabel: "Repo",
    projectHint: "owner/nama-repo seperti di alamatnya, misal bank-qa/qanvas-skenario",
    projectPlaceholder: "owner/nama-repo",
    tokenHint: "Buat di GitHub: Settings → Developer settings → Personal access tokens. Fine-grained: pilih repo ini, izin Contents dan Pull requests “Read and write” (atau token classic dengan scope “repo”).",
  },
} as const;

/** Form koneksi repo untuk satu tingkat (project / folder / file); juga dipakai di dialog Pengaturan Explorer. */
export function RepoSettingsForm({
  scope,
  label,
  note,
  initial,
  onSaved,
  onCancel,
}: {
  /** tingkat tempat pengaturan disimpan */
  scope: string;
  /** nama tingkat itu, misal project “easycash” / folder “Login” */
  label: string;
  note?: string;
  initial: RepoSettings | null;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState({
    provider: (initial?.provider || "gitlab") as RepoSettings["provider"],
    url: initial?.url || "",
    project: initial?.project || "",
    branch: initial?.branch || "main",
    folder: initial?.folder || "workflows",
    token: initial?.token || "",
    /** pinjam token project lain di server yang sama (tokennya tidak pernah lewat browser) */
    reuseTokenFrom: "",
  });
  const normUrl = (u: string) => (u || (form.provider === "github" ? "https://github.com" : "")).trim().replace(/\/+$/, "").toLowerCase();
  const sources = (initial?.tokenSources ?? []).filter((x) => x.id !== scope && x.provider === form.provider && x.url === normUrl(form.url));
  const reusing = sources.find((x) => x.id === form.reuseTokenFrom);
  const payload = () => {
    const { reuseTokenFrom, ...rest } = form;
    return reusing ? { ...rest, token: "", reuseTokenFrom } : rest;
  };
  const [busy, setBusy] = useState<"" | "test" | "save">("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: Exclude<keyof typeof form, "provider">) => (v: string) =>
    // mengetik token sendiri = berhenti meminjam token project lain
    setForm((f) => ({ ...f, [k]: v, ...(k === "token" ? { reuseTokenFrom: "" } : {}) }));
  const tx = PROVIDER_TEXT[form.provider];
  const t = repoTerms(form.provider);
  // ganti penyedia: token lama milik penyedia lain, jadi dikosongkan
  const switchProvider = (provider: RepoSettings["provider"]) =>
    setForm((f) => {
      if (f.provider === provider) return f;
      const url = provider === "github" ? (f.url && !/gitlab/i.test(f.url) ? f.url : "https://github.com") : /github\.com$/i.test(f.url) ? "" : f.url;
      return { ...f, provider, url, token: f.token === "********" ? "" : f.token, reuseTokenFrom: "" };
    });

  async function test() {
    setBusy("test");
    setResult(null);
    try {
      const r = await api.repo.test(scope, payload());
      if (r.missingBranch) {
        setResult({ ok: false, text: `Terhubung sebagai ${r.user} ke ${r.project}, tapi branch “${r.missingBranch}” tidak ada. Branch bawaan repo ini “${r.defaultBranch}”.` });
      } else if (r.empty) {
        setResult({ ok: true, text: `Terhubung sebagai ${r.user} ke ${r.project}. Repo masih kosong: saat skenario pertama diajukan, QAnvas membuat README di branch “${form.branch}” lalu membuka pengajuannya.` });
      } else {
        setResult({ ok: true, text: `Terhubung sebagai ${r.user} ke ${r.project} · ${r.scenarios} skenario resmi di ${form.folder}/` });
      }
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  async function save() {
    setBusy("save");
    setResult(null);
    try {
      await api.repo.saveSettings(scope, payload());
      onSaved();
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="flex min-h-0 flex-col overflow-y-auto">
      <p className="mb-3 rounded-lg bg-accent/8 px-3 py-2 text-[13px]">
        Pengaturan repo untuk <b>{label}</b>. {note ?? ""} Subproject atau file tertentu bisa memakai repo lain: klik kanan di Explorer › <b>Pengaturan…</b>
      </p>
      {!initial?.configured && <p className="mb-3 text-[13px]">{tx.intro}</p>}
      <Field label="Penyedia" group>
        <Segmented value={form.provider} onChange={switchProvider} options={[["gitlab", "GitLab"], ["github", "GitHub"]]} />
      </Field>
      <Field label={`Alamat ${t.name}`} hint={tx.urlHint}>
        <Input value={form.url} onChange={(e) => set("url")(e.target.value)} placeholder={tx.urlPlaceholder} />
      </Field>
      <Field label={tx.projectLabel} hint={tx.projectHint}>
        <Input value={form.project} onChange={(e) => set("project")(e.target.value)} placeholder={tx.projectPlaceholder} />
      </Field>
      <Row>
        <Field label="Branch resmi"><Input value={form.branch} onChange={(e) => set("branch")(e.target.value)} /></Field>
        <Field label="Folder skenario"><Input value={form.folder} onChange={(e) => set("folder")(e.target.value)} /></Field>
      </Row>
      <Field label="Personal Access Token" hint={`${tx.tokenHint} Token milik Anda sendiri, disimpan hanya di laptop ini dan tidak dikirim ke browser.`}>
        {reusing ? (
          <p className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-[13px]">
            <span className="flex-1">Memakai token dari <b>{reusing.name}</b>.</span>
            <Button size="sm" onClick={() => setForm((f) => ({ ...f, reuseTokenFrom: "" }))}>Isi token sendiri</Button>
          </p>
        ) : (
          <PasswordInput value={form.token} onChange={set("token")} />
        )}
        {!reusing && sources.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
            Atau pakai token yang sudah tersimpan untuk {t.name} yang sama:
            {sources.map((x) => (
              <Button key={x.id} size="sm" onClick={() => setForm((f) => ({ ...f, reuseTokenFrom: x.id, token: "" }))}>{x.name}</Button>
            ))}
          </div>
        )}
      </Field>
      {initial?.configured && form.provider !== initial.provider && (
        <p className="mb-3 rounded-lg bg-warning/20 px-3 py-2 text-[12.5px]">
          Setelah pindah penyedia, workflow yang terhubung ke repo lama dianggap belum di repo. Skenario di repo baru tetap bisa diambil, dan workflow bisa diajukan ulang.
        </p>
      )}
      {result && (
        <p role="status" className={`mb-3 rounded-lg px-3 py-2 text-[13px] ${result.ok ? "bg-success/12 text-success" : "bg-danger/10 text-danger"}`}>{result.text}</p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && <Button onClick={onCancel}>Batal</Button>}
        <Button disabled={!!busy} onClick={test}>{busy === "test" && <Loader2 className="size-4 animate-spin" />}Tes koneksi</Button>
        <Button variant="primary" disabled={!!busy} onClick={save}>{busy === "save" && <Loader2 className="size-4 animate-spin" />}Simpan</Button>
      </div>
    </div>
  );
}

function Tabs({ value, onChange, counts }: { value: "list" | "proposals"; onChange: (v: "list" | "proposals") => void; counts: { list: number; proposals: number } }) {
  const tab = (k: "list" | "proposals", label: string, n: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={value === k}
      onClick={() => onChange(k)}
      className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] font-medium ${value === k ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"}`}
    >
      {label}
      <span className={`ml-1.5 rounded-full px-1.5 text-[11px] ${value === k ? "bg-accent/12" : "bg-line/70"}`}>{n}</span>
    </button>
  );
  return (
    <div role="tablist" className="flex border-b border-line">
      {tab("list", "Skenario", counts.list)}
      {tab("proposals", "Pengajuan", counts.proposals)}
    </div>
  );
}
