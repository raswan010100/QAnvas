"use client";
// Explorer ala IntelliJ / VS Code: pohon project › folder (subproject) › file (workflow / alur kartu).
// Repo GitLab/GitHub, TestRail, dan folder report diatur di project dan bisa diganti per folder (subproject)
// atau per file lewat klik kanan › Pengaturan; yang tidak mengatur sendiri ikut induknya.
// Folder ikut menjadi folder di repo saat diajukan. Klik file untuk membuka alurnya di kanvas.
import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  FilePlus2,
  Folder,
  FileInput,
  FolderInput,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  Workflow as FileIcon,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import type { ProjectSummary, SettingKind, WorkflowSummary } from "@/shared/types";
import { SettingsDialog, type SettingsTarget } from "@/components/settings/SettingsDialog";
import { OpenFromDiskDialog, pickNative, type OpenMode } from "./OpenFromDisk";

type ProjNode = { kind: "project"; key: string; project: string; name: string; meta: ProjectSummary; children: TreeNode[] };
type FolderNode = { kind: "folder"; key: string; project: string; path: string; name: string; children: TreeNode[] };
/** disk: dari komputer ("folder" = di folder yang dibuka, "file" = dibuka sendiri); path = lokasinya */
type FileNode = { kind: "file"; key: string; project: string; folder: string; id: string; name: string; disk?: "folder" | "file"; path?: string };
type TreeNode = ProjNode | FolderNode | FileNode;

type Edit = { kind: "new-file" | "new-folder"; project: string; folder: string } | { kind: "new-project" } | { kind: "rename"; node: TreeNode };
/** open = menu tombol "Buka" (folder / file dari komputer) */
type Menu = { x: number; y: number; node: TreeNode | null; open?: boolean };

const OPEN_KEY = "qanvas.explorer.open";
const pkey = (p: string) => `p:${p}`;
const fkey = (p: string, path: string) => `f:${p}:${path}`;
const wkey = (id: string) => `w:${id}`;
const parentOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const join = (a: string, b: string) => (a ? `${a}/${b}` : b);
const inFolder = (f: string, parent: string) => f === parent || f.startsWith(`${parent}/`);
const KIND_TEXT: Record<SettingKind, string> = { repo: "Repository", testrail: "TestRail", report: "folder report" };

/** Alamat tingkat untuk pengaturan (lihat projects.js di server). */
function settingsTarget(n: TreeNode, projectName: string): SettingsTarget {
  if (n.kind === "project" && n.meta.loose) return { scope: n.project, level: "project", label: "area di luar project", projectName: "" };
  if (n.kind === "project") return { scope: n.project, level: "project", label: `project “${n.name}”`, projectName };
  if (n.kind === "folder") return { scope: `f:${n.project}:${n.path}`, level: "folder", label: `folder “${n.path}”`, projectName };
  return { scope: `w:${n.id}`, level: "file", label: `file “${n.name}”`, projectName };
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "id", { sensitivity: "base", numeric: true });

/** Susun pohon dari daftar project (beserta folder kosongnya) dan workflow. */
function buildTree(projects: ProjectSummary[], wfs: WorkflowSummary[]) {
  const index = new Map<string, TreeNode>();
  const roots = projects.map((p) => {
    const root: ProjNode = { kind: "project", key: pkey(p.id), project: p.id, name: p.name, meta: p, children: [] };
    index.set(root.key, root);
    const folders = new Map<string, FolderNode>();
    const childrenOf = (path: string): TreeNode[] => {
      if (!path) return root.children;
      let f = folders.get(path);
      if (!f) {
        f = { kind: "folder", key: fkey(p.id, path), project: p.id, path, name: baseOf(path), children: [] };
        folders.set(path, f);
        index.set(f.key, f);
        childrenOf(parentOf(path)).push(f);
      }
      return f.children;
    };
    for (const f of p.folders || []) childrenOf(f);
    for (const w of wfs) {
      if ((w.project || "default") !== p.id) continue;
      const file: FileNode = { kind: "file", key: wkey(w.id), project: p.id, folder: w.folder || "", id: w.id, name: w.name, disk: w.disk, path: w.path };
      index.set(file.key, file);
      childrenOf(w.folder || "").push(file);
    }
    // folder dulu, lalu file; masing-masing urut nama
    const sort = (list: TreeNode[]) => {
      list.sort((a, b) => (a.kind === "file") === (b.kind === "file") ? byName(a, b) : a.kind === "file" ? 1 : -1);
      for (const n of list) if (n.kind !== "file") sort(n.children);
    };
    sort(root.children);
    return root;
  });
  // file & folder di luar project: isinya tampil langsung di akar pohon (bukan sebagai project)
  const loose = roots.find((r) => r.meta.loose) ?? null;
  return { roots: roots.filter((r) => !r.meta.loose), loose, index };
}

/** Key project & folder di atas sebuah file (untuk membuka jalur ke file yang sedang dibuka). */
function ancestorKeys(project: string, folder: string) {
  const keys = [pkey(project)];
  const segs = folder ? folder.split("/") : [];
  for (let i = 1; i <= segs.length; i++) keys.push(fkey(project, segs.slice(0, i).join("/")));
  return keys;
}

export function Explorer({
  projects: initialProjects,
  list,
  flush,
  onProjects,
}: {
  projects: ProjectSummary[];
  list: WorkflowSummary[];
  flush: () => Promise<void>;
  /** daftar project berubah (nama baru, project baru): toolbar ikut memperbarui nama project */
  onProjects: (p: ProjectSummary[]) => void;
}) {
  const router = useRouter();
  const curId = useEditor((s) => s.workflow.id);
  const curName = useEditor((s) => s.workflow.name);
  const curProject = useEditor((s) => s.workflow.project || "default");
  const curFolder = useEditor((s) => s.workflow.folder || "");

  const [projects, setProjects] = useState(initialProjects);
  const [wfs, setWfs] = useState(list);
  const [open, setOpen] = useState<Set<string>>(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(OPEN_KEY) || "[]");
    } catch {
      /* belum pernah disimpan */
    }
    return new Set([...saved, ...ancestorKeys(curProject, curFolder)]);
  });
  const [selected, setSelected] = useState<string>(wkey(curId));
  const [edit, setEdit] = useState<Edit | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [settings, setSettings] = useState<SettingsTarget | null>(null);
  /** penjelajah disk (mode browser) untuk "Buka folder…" / "Buka file…" */
  const [opening, setOpening] = useState<OpenMode | null>(null);
  const dragged = useRef<TreeNode | null>(null);
  const activeRow = useRef<HTMLDivElement | null>(null);

  const { roots, loose, index } = useMemo(() => buildTree(projects, wfs), [projects, wfs]);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
    } catch {
      /* penyimpanan browser tidak tersedia */
    }
  }, [open]);

  // file yang sedang dibuka terlihat di daftar
  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: "nearest" });
  }, []);

  // kembali ke jendela ini (misal setelah mengubah file di Finder / git pull): daftar file disegarkan
  useEffect(() => {
    const onFocus = () => void refresh().catch(() => {});
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh selalu memakai state terbaru lewat setter
  }, []);

  // pesan singkat hilang sendiri
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.ok ? 3500 : 8000);
    return () => clearTimeout(t);
  }, [note]);

  // menu klik kanan tertutup saat klik di tempat lain / Escape / scroll
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  async function refresh() {
    const [p, w] = await Promise.all([api.projects.list(), api.listWorkflows()]);
    setProjects(p);
    setWfs(w);
    onProjects(p);
  }

  async function act(fn: () => Promise<void | string>) {
    setBusy(true);
    try {
      const msg = await fn();
      if (msg) setNote({ ok: true, text: msg });
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const expand = (...keys: string[]) => setOpen((s) => new Set([...s, ...keys]));
  const toggle = (key: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  /** folder file yang sedang dibuka berubah (pindah / ganti nama folder): perbarui store tanpa memicu simpan */
  const setCurrentFolder = (folder: string) => useEditor.setState((s) => ({ workflow: { ...s.workflow, folder } }));

  async function openFile(id: string) {
    if (id === curId) return;
    await flush();
    router.push(`/workflows/${id}`);
  }

  /** Tempat file/folder baru: di dalam folder/project yang dipilih; tanpa pilihan = di luar project (akar pohon). */
  function targetOf(key: string | null): { project: string; folder: string } {
    const n = key ? index.get(key) : null;
    if (n?.kind === "project") return { project: n.project, folder: "" };
    if (n?.kind === "folder") return { project: n.project, folder: n.path };
    if (n?.kind === "file") return { project: n.project, folder: n.folder };
    return { project: loose?.project ?? curProject, folder: loose ? "" : curFolder };
  }

  function startNew(kind: "new-file" | "new-folder", key: string | null = selected) {
    const t = targetOf(key);
    expand(...ancestorKeys(t.project, t.folder));
    setEdit({ kind, ...t });
  }

  // ---------- aksi ----------

  const createFile = (project: string, folder: string, name: string) =>
    act(async () => {
      const wf = await api.createWorkflow({
        project,
        folder,
        name,
        nodes: [{ id: "n1", type: "start", position: { x: 40, y: 120 }, data: { name: "Start" } }],
        edges: [],
      });
      await flush();
      router.push(`/workflows/${wf.id}`);
    });

  const createFolder = (project: string, parent: string, name: string) =>
    act(async () => {
      const path = join(parent, name);
      await api.projects.createFolder(project, path);
      await refresh();
      expand(...ancestorKeys(project, path));
      setSelected(fkey(project, path));
    });

  const createProject = (name: string) =>
    act(async () => {
      const p = await api.projects.create(name);
      await refresh();
      expand(pkey(p.id));
      setSelected(pkey(p.id));
      return `Project “${p.name}” dibuat. Atur repo, TestRail, dan folder report-nya lewat klik kanan › Pengaturan…`;
    });

  /** Folder berpindah/ganti nama: key folder yang terbuka & folder file yang sedang dibuka ikut berubah. */
  function afterFolderMove(project: string, from: string, to: string) {
    setOpen((s) => {
      const n = new Set<string>();
      for (const k of s) {
        const pre = `f:${project}:`;
        if (k.startsWith(pre) && inFolder(k.slice(pre.length), from)) n.add(pre + to + k.slice(pre.length + from.length));
        else n.add(k);
      }
      return n;
    });
    if (curProject === project && inFolder(curFolder, from)) setCurrentFolder(to + curFolder.slice(from.length));
  }

  const rename = (node: TreeNode, name: string) =>
    act(async () => {
      if (name === node.name) return;
      if (node.kind === "project") {
        await api.projects.rename(node.project, name);
      } else if (node.kind === "folder") {
        const to = join(parentOf(node.path), name);
        await api.projects.renameFolder(node.project, node.path, to);
        afterFolderMove(node.project, node.path, to);
      } else if (node.id === curId) {
        // file yang sedang dibuka: lewat editor, supaya tersimpan otomatis bersama perubahan lain
        useEditor.getState().setName(name);
        await flush();
      } else {
        await api.patchWorkflow(node.id, { name });
      }
      await refresh();
    });

  const move = (node: TreeNode, project: string, folder: string) =>
    act(async () => {
      if (node.kind === "project") return;
      if (node.project !== project) throw new Error("Memindahkan ke project lain belum didukung: tiap project punya repo, folder report, dan TestRail sendiri.");
      if (node.kind === "file") {
        if (node.folder === folder) return;
        await api.patchWorkflow(node.id, { folder });
        if (node.id === curId) setCurrentFolder(folder);
      } else {
        const to = join(folder, node.name);
        if (to === node.path) return;
        if (inFolder(folder, node.path)) throw new Error("Folder tidak bisa dipindah ke dalam dirinya sendiri.");
        await api.projects.renameFolder(node.project, node.path, to);
        afterFolderMove(node.project, node.path, to);
      }
      expand(...ancestorKeys(project, folder));
      await refresh();
      return `“${node.name}” dipindah ke ${folder || projects.find((p) => p.id === project)?.name || "project"}`;
    });

  const remove = (node: TreeNode) =>
    act(async () => {
      if (node.kind === "file") {
        const ask = node.disk
          ? `Hapus file “${node.name}” dari disk?\n${node.path}\n\nFile-nya benar-benar dihapus dari komputer.`
          : `Hapus file “${node.name}”? Alur kartunya ikut terhapus dari komputer ini (versi di repo tidak terhapus).`;
        if (!window.confirm(ask)) return;
        await api.deleteWorkflow(node.id);
        if (node.id === curId) {
          router.push(`/?project=${encodeURIComponent(node.project)}`);
          return;
        }
      } else if (node.kind === "folder") {
        const onDisk = projects.find((p) => p.id === node.project)?.disk;
        if (!window.confirm(onDisk ? `Hapus folder “${node.path}” dari disk? (hanya bisa kalau folder itu kosong)` : `Hapus folder “${node.path}”?`)) return;
        await api.projects.deleteFolder(node.project, node.path);
      } else {
        if (node.meta.disk) {
          if (!window.confirm(`Tutup folder “${node.name}”?\n${node.meta.disk}\n\nFile di disk tidak dihapus; folder bisa dibuka lagi kapan saja.`)) return;
          await api.projects.remove(node.project);
          if (curProject === node.project) {
            router.push("/");
            return;
          }
          await refresh();
          return `Folder “${node.name}” ditutup.`;
        }
        if (!window.confirm(`Hapus project “${node.name}”?`)) return;
        await api.projects.remove(node.project);
      }
      await refresh();
    });

  /** Tutup file yang dibuka sendiri dari disk (file-nya tetap ada). */
  const closeFile = (node: FileNode) =>
    act(async () => {
      await api.disk.closeFile(node.id);
      if (node.id === curId) {
        router.push("/");
        return;
      }
      await refresh();
      return `File “${node.name}” ditutup (tetap ada di ${node.path}).`;
    });

  // ---------- buka dari komputer ----------

  async function startOpen(mode: OpenMode) {
    try {
      const native = await pickNative(mode);
      if (native === undefined) setOpening(mode);
      else if (native) {
        const err = await finishOpen(mode, native);
        if (err) setNote({ ok: false, text: err });
      }
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    }
  }

  /** Buka folder / file; kembalikan pesan kesalahan atau null kalau berhasil. */
  async function finishOpen(mode: OpenMode, where: string): Promise<string | null> {
    setBusy(true);
    try {
      if (mode === "folder") {
        const pr = await api.disk.openFolder(where);
        setOpening(null);
        await refresh();
        expand(pkey(pr.id));
        setSelected(pkey(pr.id));
        setNote({
          ok: true,
          text: pr.existed
            ? `Folder “${pr.name}” sudah terbuka.`
            : `Folder dibuka sebagai project “${pr.name}”. Perubahan langsung disimpan ke file di ${pr.disk}, termasuk password & nilai rahasia (hati-hati kalau folder ini di-commit ke git).`,
        });
        return null;
      }
      const r = await api.disk.openFile(where);
      setOpening(null);
      await flush();
      router.push(`/workflows/${r.id}`);
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      setBusy(false);
    }
  }

  function openSettings(n: TreeNode) {
    setSelected(n.key);
    setSettings(settingsTarget(n, projects.find((p) => p.id === n.project)?.name ?? ""));
  }

  // ---------- seret & lepas ----------

  function canDrop(target: TreeNode) {
    const d = dragged.current;
    if (!d || d.kind === "project" || target.kind === "file") return false;
    const folder = target.kind === "folder" ? target.path : "";
    if (d.project !== target.project) return true; // ditolak dengan pesan saat dilepas
    if (d.kind === "file") return d.folder !== folder;
    return !inFolder(folder, d.path) && parentOf(d.path) !== folder;
  }

  const dropProps = (target: TreeNode) =>
    target.kind === "file"
      ? {}
      : {
          onDragOver: (e: DragEvent) => {
            if (!canDrop(target)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            setDropKey(target.key);
          },
          onDragLeave: () => setDropKey((k) => (k === target.key ? null : k)),
          onDrop: (e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setDropKey(null);
            const d = dragged.current;
            dragged.current = null;
            if (d) move(d, target.project, target.kind === "folder" ? target.path : "");
          },
        };

  // ---------- tampilan ----------

  function onKeyDown(e: React.KeyboardEvent) {
    if (edit || (e.target as HTMLElement).tagName === "INPUT") return;
    // Esc = lepas pilihan, supaya file / folder baru dibuat di luar project
    if (e.key === "Escape") {
      // Esc yang menutup menu klik kanan tidak melepas pilihan
      if (!menu) setSelected("");
      return;
    }
    const n = index.get(selected);
    if (!n) return;
    if (e.key === "F2") {
      e.preventDefault();
      setEdit({ kind: "rename", node: n });
    } else if (e.key === "Delete") {
      e.preventDefault();
      remove(n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (n.kind === "file") openFile(n.id);
      else toggle(n.key);
    }
  }

  const openOpenMenu = (e: ReactMouseEvent) => {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMenu({ x: Math.min(r.left, window.innerWidth - 270), y: r.bottom + 4, node: null, open: true });
  };

  const openMenu = (e: ReactMouseEvent, node: TreeNode | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (node) setSelected(node.key);
    setMenu({ x: Math.min(e.clientX, window.innerWidth - 270), y: Math.min(e.clientY, window.innerHeight - 300), node });
  };

  function renderNodes(nodes: TreeNode[], depth: number, parent: { project: string; folder: string } | null): ReactNode {
    const creating = edit && (edit.kind === "new-file" || edit.kind === "new-folder") && parent && edit.project === parent.project && edit.folder === parent.folder ? edit : null;
    return (
      <>
        {creating && (
          <InlineInput
            depth={depth}
            icon={creating.kind === "new-file" ? <FileIcon className="size-4 text-accent" /> : <Folder className="size-4 text-warning" />}
            placeholder={creating.kind === "new-file" ? "Nama file, misal Login valid" : "Nama folder"}
            onDone={(v) => {
              setEdit(null);
              if (!v) return;
              if (creating.kind === "new-file") createFile(creating.project, creating.folder, v);
              else createFolder(creating.project, creating.folder, v);
            }}
          />
        )}
        {nodes.map((n) => renderNode(n, depth))}
      </>
    );
  }

  function renderNode(n: TreeNode, depth: number): ReactNode {
    const renaming = edit?.kind === "rename" && edit.node.key === n.key;
    if (renaming) {
      const icon = n.kind === "project" ? <FolderKanban className="size-4 text-accent" /> : n.kind === "folder" ? <Folder className="size-4 text-warning" /> : <FileIcon className="size-4 text-accent" />;
      return (
        <div key={n.key}>
          <InlineInput
            depth={depth}
            icon={icon}
            initial={n.kind === "file" && n.id === curId ? curName : n.name}
            onDone={(v) => {
              setEdit(null);
              if (v) rename(n, v);
            }}
          />
          {n.kind !== "file" && open.has(n.key) && renderNodes(n.children, depth + 1, { project: n.project, folder: n.kind === "folder" ? n.path : "" })}
        </div>
      );
    }
    const isOpen = n.kind !== "file" && open.has(n.key);
    const active = n.kind === "file" && n.id === curId;
    const label = n.kind === "file" && active ? curName || n.name : n.name;
    const Icon = n.kind === "project" ? (n.meta.disk ? HardDrive : FolderKanban) : n.kind === "folder" ? (isOpen ? FolderOpen : Folder) : FileIcon;
    const meta = projects.find((p) => p.id === n.project);
    const custom: SettingKind[] = n.kind === "folder" ? meta?.customFolders?.[n.path] ?? [] : n.kind === "file" ? meta?.customFiles?.[n.id] ?? [] : [];
    return (
      <div key={n.key} {...dropProps(n)}>
        <div
          ref={active ? activeRow : undefined}
          role="treeitem"
          aria-selected={selected === n.key}
          aria-expanded={n.kind === "file" ? undefined : isOpen}
          data-explorer={n.key}
          draggable={n.kind !== "project" && !(n.kind === "file" && n.disk === "file")}
          onDragStart={(e) => {
            dragged.current = n;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", n.key);
          }}
          onDragEnd={() => {
            dragged.current = null;
            setDropKey(null);
          }}
          onClick={() => {
            setSelected(n.key);
            if (n.kind === "file") openFile(n.id);
            else toggle(n.key);
          }}
          onContextMenu={(e) => openMenu(e, n)}
          title={
            n.kind === "project"
              ? `${n.name}${n.meta.disk ? ` · folder di komputer: ${n.meta.disk}` : ""}${n.meta.repo ? ` · ${n.meta.repo}` : ""}`
              : n.kind === "folder"
                ? n.path
                : n.path
                  ? `${label} · ${n.path}`
                  : label
          }
          style={{ paddingLeft: 6 + depth * 12 }}
          className={cn(
            "group flex h-7 cursor-pointer select-none items-center gap-1 rounded-md pr-1 text-[13px]",
            active ? "bg-accent/12 font-medium text-accent" : "hover:bg-canvas",
            selected === n.key && !active && "bg-canvas ring-1 ring-inset ring-line",
            dropKey === n.key && "bg-accent/15 ring-1 ring-inset ring-accent",
            n.kind === "project" && "font-semibold",
          )}
        >
          <span className="grid size-4 flex-none place-items-center text-muted">
            {n.kind !== "file" && (isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />)}
          </span>
          <Icon className={cn("size-4 flex-none", n.kind === "folder" ? "text-warning" : "text-accent")} />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {custom.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openSettings(n);
              }}
              title={`Mengatur sendiri: ${custom.map((k) => KIND_TEXT[k]).join(", ")} (klik untuk membuka Pengaturan)`}
              aria-label={`Pengaturan sendiri: ${custom.map((k) => KIND_TEXT[k]).join(", ")}`}
              className="grid size-5 flex-none place-items-center rounded text-accent hover:bg-panel"
            >
              <Settings2 className="size-3.5" />
            </button>
          )}
          {n.kind !== "file" && (
            <span className="hidden flex-none items-center gap-0.5 group-hover:flex">
              <RowAction title="File baru di sini" onClick={() => startNew("new-file", n.key)}><FilePlus2 className="size-3.5" /></RowAction>
              <RowAction title="Folder baru di sini" onClick={() => startNew("new-folder", n.key)}><FolderPlus className="size-3.5" /></RowAction>
            </span>
          )}
        </div>
        {n.kind !== "file" && isOpen && (
          <>
            {renderNodes(n.children, depth + 1, { project: n.project, folder: n.kind === "folder" ? n.path : "" })}
            {n.kind === "project" && n.children.length === 0 && !(edit && "project" in edit && edit.project === n.project) && (
              <p style={{ paddingLeft: 22 + (depth + 1) * 12 }} className="py-1 pr-2 text-[12px] text-muted">
                Kosong. Klik kanan untuk membuat file atau folder.
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  const m = menu?.node ?? null;
  const newAt = targetOf(selected || null);
  const whereNew =
    newAt.project === loose?.project
      ? newAt.folder ? `di folder “${newAt.folder}” (di luar project)` : "di luar project"
      : `di ${newAt.folder ? `folder “${newAt.folder}”` : `project “${projects.find((p) => p.id === newAt.project)?.name ?? ""}”`}`;
  return (
    <aside className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-panel" aria-label="Explorer">
      <div className="flex items-center gap-0.5 px-3 pb-1.5 pt-3">
        <h2 className="mr-auto font-display text-[12px] font-semibold uppercase tracking-wide text-muted">Explorer</h2>
        {busy && <Loader2 className="size-3.5 animate-spin text-muted" />}
        <HeaderAction title={`File baru (alur kartu) ${whereNew}`} onClick={() => startNew("new-file")}><FilePlus2 className="size-4" /></HeaderAction>
        <HeaderAction title={`Folder baru ${whereNew}`} onClick={() => startNew("new-folder")}><FolderPlus className="size-4" /></HeaderAction>
        <HeaderAction title="Project baru (repo, folder report & TestRail sendiri)" onClick={() => setEdit({ kind: "new-project" })}><Plus className="size-4" /></HeaderAction>
        <HeaderAction title="Ciutkan semua" onClick={() => setOpen(new Set())}><ChevronsDownUp className="size-4" /></HeaderAction>
        <HeaderAction title="Buka folder / file dari komputer" onClick={(e) => openOpenMenu(e)}><FolderInput className="size-4" /></HeaderAction>
        <HeaderAction title="Muat ulang" onClick={() => act(refresh)}><RefreshCw className="size-4" /></HeaderAction>
      </div>
      {note && (
        <p role={note.ok ? "status" : "alert"} className={cn("mx-2 mb-1.5 rounded-md px-2 py-1.5 text-[12px]", note.ok ? "bg-success/12" : "bg-danger/10 text-danger")}>
          {note.text}
        </p>
      )}
      <div
        role="tree"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => {
          setSelected("");
          openMenu(e, null);
        }}
        // klik area kosong = lepas pilihan (file / folder baru dibuat di luar project)
        onClick={(e) => e.target === e.currentTarget && setSelected("")}
        // seret ke area kosong = pindah ke akar “di luar project”
        onDragOver={(e) => {
          const h = loose ? dropProps(loose) : {};
          if ("onDragOver" in h) h.onDragOver?.(e);
        }}
        onDragLeave={() => {
          const h = loose ? dropProps(loose) : {};
          if ("onDragLeave" in h) h.onDragLeave?.();
        }}
        onDrop={(e) => {
          const h = loose ? dropProps(loose) : {};
          if ("onDrop" in h) h.onDrop?.(e);
        }}
        className={cn("min-h-0 flex-1 overflow-y-auto px-1.5 pb-6 outline-none", loose && dropKey === loose.key && "bg-accent/8")}
      >
        {edit?.kind === "new-project" && (
          <InlineInput
            depth={0}
            icon={<FolderKanban className="size-4 text-accent" />}
            placeholder="Nama project, misal Kredit"
            onDone={(v) => {
              setEdit(null);
              if (v) createProject(v);
            }}
          />
        )}
        {roots.map((r) => renderNode(r, 0))}
        {loose && renderNodes(loose.children, 0, { project: loose.project, folder: "" })}
      </div>
      <p className="border-t border-line px-3 py-2 text-[11.5px] leading-snug text-muted">
        Klik kanan untuk membuat, mengganti nama, menghapus, atau <b>Pengaturan</b>. Klik area kosong (atau Esc) untuk membuat di luar project. Ikon <FolderInput className="inline size-3.5" /> membuka folder / file dari komputer.
      </p>

      {settings && <SettingsDialog target={settings} onClose={() => setSettings(null)} onChanged={() => act(refresh)} />}

      {menu && (
        <div
          role="menu"
          style={{ left: menu.x, top: menu.y }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-50 min-w-64 rounded-lg border border-line bg-panel p-1 text-[13px] shadow-lg"
        >
          {!m && (
            <>
              <MenuItem icon={<FolderInput className="size-4" />} onClick={() => { setMenu(null); startOpen("folder"); }}>
                Buka folder… <span className="ml-auto text-[11px] text-muted">dari komputer</span>
              </MenuItem>
              <MenuItem icon={<FileInput className="size-4" />} onClick={() => { setMenu(null); startOpen("file"); }}>
                Buka file… <span className="ml-auto text-[11px] text-muted">.qanvas.json</span>
              </MenuItem>
            </>
          )}
          {!m && !menu.open && (
            <>
              <div className="my-1 border-t border-line" />
              <MenuItem icon={<FilePlus2 className="size-4" />} onClick={() => { setMenu(null); startNew("new-file", null); }}>File baru <span className="ml-auto text-[11px] text-muted">di luar project</span></MenuItem>
              <MenuItem icon={<FolderPlus className="size-4" />} onClick={() => { setMenu(null); startNew("new-folder", null); }}>Folder baru <span className="ml-auto text-[11px] text-muted">di luar project</span></MenuItem>
              <MenuItem icon={<Plus className="size-4" />} onClick={() => { setMenu(null); setEdit({ kind: "new-project" }); }}>Project baru</MenuItem>
              {loose && (
                <>
                  <div className="my-1 border-t border-line" />
                  <MenuItem icon={<Settings2 className="size-4" />} onClick={() => { setMenu(null); openSettings(loose); }}>
                    Pengaturan di luar project… <span className="ml-auto text-[11px] text-muted">repo · TestRail · report</span>
                  </MenuItem>
                </>
              )}
            </>
          )}
          {m && m.kind !== "file" && (
            <>
              <MenuItem icon={<FilePlus2 className="size-4" />} onClick={() => { setMenu(null); startNew("new-file", m.key); }}>File baru</MenuItem>
              <MenuItem icon={<FolderPlus className="size-4" />} onClick={() => { setMenu(null); startNew("new-folder", m.key); }}>Folder baru</MenuItem>
            </>
          )}
          {m?.kind === "file" && (
            <MenuItem icon={<FileIcon className="size-4" />} onClick={() => { setMenu(null); openFile(m.id); }} disabled={m.id === curId}>Buka</MenuItem>
          )}
          {m && (
            <>
              <MenuItem icon={<Settings2 className="size-4" />} onClick={() => { setMenu(null); openSettings(m); }}>
                Pengaturan… <span className="ml-auto text-[11px] text-muted">repo · TestRail · report</span>
              </MenuItem>
              <div className="my-1 border-t border-line" />
              <MenuItem icon={<Pencil className="size-4" />} onClick={() => { setMenu(null); setEdit({ kind: "rename", node: m }); }}>Ganti nama <kbd className="ml-auto text-[11px] text-muted">F2</kbd></MenuItem>
              {m.kind === "file" && m.disk === "file" && (
                <MenuItem icon={<X className="size-4" />} onClick={() => { setMenu(null); closeFile(m); }}>
                  Tutup file <span className="ml-auto text-[11px] text-muted">tetap di disk</span>
                </MenuItem>
              )}
              {m.kind === "project" && m.meta.disk ? (
                <MenuItem icon={<X className="size-4" />} onClick={() => { setMenu(null); remove(m); }}>
                  Tutup folder <span className="ml-auto text-[11px] text-muted">file tetap di disk</span>
                </MenuItem>
              ) : (
                <MenuItem
                  icon={<Trash2 className="size-4" />}
                  danger
                  disabled={m.kind === "project" && m.meta.isDefault}
                  title={m.kind === "project" && m.meta.isDefault ? "Project Default tidak bisa dihapus (boleh diganti namanya)" : undefined}
                  onClick={() => {
                    setMenu(null);
                    remove(m);
                  }}
                >
                  {m.kind !== "project" && (m.kind === "file" ? m.disk : projects.find((p) => p.id === m.project)?.disk) ? "Hapus dari disk" : "Hapus"}
                  <kbd className="ml-auto text-[11px] text-muted">Del</kbd>
                </MenuItem>
              )}
            </>
          )}
        </div>
      )}
      {opening && <OpenFromDiskDialog mode={opening} onClose={() => setOpening(null)} onPick={(p) => finishOpen(opening, p)} />}
    </aside>
  );
}

function InlineInput({ depth, icon, initial = "", placeholder, onDone }: { depth: number; icon: ReactNode; initial?: string; placeholder?: string; onDone: (value: string | null) => void }) {
  const done = useRef(false);
  const finish = (v: string) => {
    if (done.current) return;
    done.current = true;
    onDone(v.trim() || null);
  };
  return (
    <div style={{ paddingLeft: 6 + depth * 12 }} className="flex h-7 items-center gap-1 pr-1">
      <span className="size-4 flex-none" />
      <span className="flex-none">{icon}</span>
      <input
        autoFocus
        aria-label={placeholder || "Nama"}
        defaultValue={initial}
        placeholder={placeholder}
        maxLength={120}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") finish(e.currentTarget.value);
          if (e.key === "Escape") finish("");
          e.stopPropagation();
        }}
        onBlur={(e) => finish(e.currentTarget.value)}
        className="h-6 min-w-0 flex-1 rounded border border-accent bg-canvas px-1.5 text-[13px] outline-none"
      />
    </div>
  );
}

function HeaderAction({ title, onClick, children }: { title: string; onClick: (e: ReactMouseEvent) => void; children: ReactNode }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className="grid size-6 place-items-center rounded text-muted hover:bg-canvas hover:text-ink">
      {children}
    </button>
  );
}

function RowAction({ title, onClick, children }: { title: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="grid size-5 place-items-center rounded text-muted hover:bg-panel hover:text-ink"
    >
      {children}
    </button>
  );
}

function MenuItem({
  icon,
  onClick,
  children,
  danger,
  disabled,
  title,
}: {
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-45",
        danger && "text-danger",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
