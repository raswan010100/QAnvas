"use client";
import { useRef } from "react";
import { ClipboardCopy, Copy, ListTree } from "lucide-react";
import { NODES } from "@/components/nodes/registry";
import type { NodeFormProps } from "@/components/nodes/types";
import { Button } from "@/components/ui/button";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { cn } from "@/lib/utils";
import { flowOf, useEditor, useSelectedNode } from "@/stores/editor";
import { useLayout } from "@/stores/layout";
import { problems } from "@/shared/validate";
import type { NodeType } from "@/shared/types";
import { CardHelp } from "./CardHelp";
import { PanelSearch } from "./PanelSearch";
import { VariableHint } from "./VariableHint";

type Field = HTMLInputElement | HTMLTextAreaElement;
const PANEL = "col-start-3 row-span-2 row-start-1 overflow-auto border-l border-line bg-panel p-4 max-[900px]:col-start-1 max-[900px]:row-span-1 max-[900px]:row-start-auto";

/** Panel kanan: form kartu yang dipilih, daftar masalah, dan chip variabel. */
export function PropertyPanel() {
  const node = useSelectedNode();
  const workflowId = useEditor((s) => s.workflow.id);
  const updateNode = useEditor((s) => s.updateNode);
  const removeNode = useEditor((s) => s.removeNode);
  const duplicateSelection = useEditor((s) => s.duplicateSelection);
  const copySelection = useEditor((s) => s.copySelection);
  const removeSelection = useEditor((s) => s.removeSelection);
  const selectFlow = useEditor((s) => s.selectFlow);
  const selection = useEditor((s) => s.selection);
  const workflow = useEditor((s) => s.workflow);
  const lastField = useRef<Field | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const open = useLayout((s) => s.rightOpen);
  const toggle = useLayout((s) => s.toggle);

  // diperkecil: strip tipis berisi nama kartu terpilih (dan ⚠ kalau isiannya belum lengkap); klik untuk membuka
  if (!open) {
    const title = node ? String(node.data.name || NODES[node.type].title) : selection.length > 1 ? `${selection.length} kartu dipilih` : "Properti";
    const warn = node ? problems(node).length > 0 : false;
    return (
      <aside className={cn(PANEL, "flex flex-col items-center gap-3 overflow-hidden px-1.5 py-3")}>
        <PanelToggle side="right" />
        <button
          type="button"
          onClick={() => toggle("right")}
          title="Buka panel properti"
          className="flex min-h-0 items-center gap-1.5 text-[13px] font-semibold text-muted [writing-mode:vertical-rl] hover:text-ink"
        >
          <span className="truncate">{title}</span>
          {warn && <span className="text-danger" title="Isian kartu belum lengkap">⚠</span>}
        </button>
      </aside>
    );
  }

  const header = (title: string) => (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h2 className="min-w-0 truncate font-display text-[13px] font-semibold text-muted">{title}</h2>
      <PanelToggle side="right" className="-mr-1.5" />
    </div>
  );

  // beberapa kartu dipilih: ringkasan dan aksi untuk semuanya
  if (!node && selection.length > 1) {
    const picked = workflow.nodes.filter((n) => selection.includes(n.id));
    return (
      <aside className={PANEL}>
        {header(`${picked.length} kartu dipilih`)}
        <ul className="mb-3 space-y-1 text-[13px]">
          {picked.map((n) => {
            const Icon = NODES[n.type].icon;
            return (
              <li key={n.id} className="flex min-w-0 items-center gap-2">
                <span className="grid size-6 flex-none place-items-center rounded text-white" style={{ background: NODES[n.type].color }}>
                  <Icon className="size-3.5" />
                </span>
                <span className="truncate">{n.data.name}</span>
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={copySelection} title="Salin ke papan klip, lalu tempel dengan Ctrl/⌘ + V (juga di workflow lain)">
            <ClipboardCopy className="size-4" />
            Salin
          </Button>
          <Button onClick={duplicateSelection} title="Buat salinan di bawahnya (Ctrl/⌘ + D)">
            <Copy className="size-4" />
            Duplikat
          </Button>
          <Button variant="danger" className="col-span-2" onClick={removeSelection}>Hapus {picked.length} kartu</Button>
        </div>
        <p className="mt-3 text-[12.5px] text-muted">
          Geser salah satu kartu untuk memindahkan semuanya. Sambungan di antara kartu ikut tersalin; sambungan ke kartu lain tidak. Shift + klik untuk menambah atau
          membuang kartu dari pilihan, Esc untuk batal.
        </p>
      </aside>
    );
  }

  if (!node) {
    return (
      <aside className={PANEL}>
        {header("Properti")}
        <p className="text-muted">Pilih sebuah kartu untuk mengatur isinya.</p>
        <p className="mt-2 text-[12.5px] text-muted">
          Pilih banyak kartu: Shift + klik, Shift + seret di area kosong, klik dua kali kartu Start untuk seluruh alurnya, atau Ctrl/⌘ + A.
        </p>
      </aside>
    );
  }

  const def = NODES[node.type];
  const Form = def.Form as React.ComponentType<NodeFormProps<NodeType>>;
  const issues = problems(node);

  return (
    <aside
      className={PANEL}
      onFocus={(e) => {
        // kotak pencarian bukan tempat menyisipkan {{variabel}}
        if ((e.target as HTMLElement).closest("[data-panel-search]")) return;
        if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && /^(text|url|search|)$/.test(e.target.type))) {
          lastField.current = e.target;
        }
      }}
    >
      {header(def.title)}
      <PanelSearch key={`search-${node.id}`} target={content} />
      <div ref={content}>
        <CardHelp key={`help-${node.type}`} type={node.type} />
        <Form key={node.id} nodeId={node.id} workflowId={workflowId} data={node.data} update={(fn) => updateNode(node.id, fn)} />
        {issues.length > 0 && (
          <ul className="mt-3.5 space-y-0.5 text-[12.5px] text-danger">
            {issues.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        {node.type !== "start" && <VariableHint getField={() => lastField.current} />}
        {node.type === "start" && (
          <Button className="mt-4 w-full" onClick={() => selectFlow(node.id)} title="Pilih kartu Start ini dan semua kartu di bawahnya (juga: klik dua kali kartu Start)">
            <ListTree className="size-4" />
            Pilih alur ({flowOf(workflow, node.id).length} kartu)
          </Button>
        )}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button onClick={duplicateSelection} title="Buat salinan kartu ini (Ctrl/⌘ + D). Untuk menempel di workflow lain: Ctrl/⌘ + C, lalu Ctrl/⌘ + V.">
            <Copy className="size-4" />
            Duplikat
          </Button>
          <Button variant="danger" onClick={() => removeNode(node.id)}>Hapus kartu</Button>
        </div>
      </div>
    </aside>
  );
}
