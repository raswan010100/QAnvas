"use client";
import { memo, useContext, useEffect, useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { useEditor } from "@/stores/editor";
import { api } from "@/lib/api";
import { RunFromStart } from "./run-context";
import { NODE_METAS } from "@/components/nodes/metas";
import { problems } from "@/shared/validate";
import type { NodeStatus, WorkflowNode } from "@/shared/types";
import { cn } from "@/lib/utils";
import { NODE_WIDTH } from "./geometry";

const STATUS_CLASS: Record<NodeStatus, string> = {
  running: "border-warning ring-4 ring-warning/30",
  ok: "border-success",
  failed: "border-danger ring-4 ring-danger/20",
};

export const NodeCard = memo(function NodeCard({ node, selected, status }: { node: WorkflowNode; selected: boolean; status?: NodeStatus }) {
  const meta = NODE_METAS[node.type];
  const Icon = meta.icon;
  const issues = problems(node);

  return (
    <div
      data-node={node.id}
      className={cn(
        "absolute cursor-move select-none rounded-xl border-[1.5px] border-line bg-panel shadow-[0_4px_14px_#0a0d1822]",
        selected && "border-accent ring-[3px] ring-accent/20",
        status && STATUS_CLASS[status],
      )}
      style={{ left: node.position.x, top: node.position.y, width: NODE_WIDTH }}
    >
      {node.type !== "start" && <Port side="in" />}
      <Port side="out" />
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: meta.color }}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate font-display text-sm font-semibold">{node.data.name}</b>
          <span className="block truncate text-xs text-muted">{meta.summary(node.data as never)}</span>
        </div>
        {node.type === "start" && <RunButton id={node.id} name={node.data.name} />}
      </div>
      {issues.length > 0 && (
        <div className="px-3 pb-2 text-[11.5px] text-danger">
          ⚠ {issues[0]}
          {issues.length > 1 && ` (+${issues.length - 1})`}
        </div>
      )}
    </div>
  );
});

function Port({ side }: { side: "in" | "out" }) {
  return (
    <span
      data-port={side}
      title={side === "out" ? "Tarik ke kartu lain untuk menyambung" : "Masukan dari kartu sebelumnya"}
      className={cn(
        "absolute top-[22px] size-4 cursor-crosshair rounded-full border-[2.5px] border-muted bg-panel hover:border-accent hover:bg-accent",
        side === "in" ? "-left-[9px]" : "-right-[9px]",
      )}
    />
  );
}

/** Tombol ▶ di kartu Start: simpan lalu jalankan semua kartu yang tersambung ke kartu ini. */
function RunButton({ id, name }: { id: string; name: string }) {
  const run = useContext(RunFromStart);
  // info run alur ini (bisa beberapa alur jalan bersamaan)
  const info = useEditor((s) => s.runs[id]);
  const running = !!info?.running;
  const [stopping, setStopping] = useState(false);
  // reset indikator "menghentikan" begitu run benar-benar berhenti
  useEffect(() => {
    if (!running) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset indikator saat run berakhir
      setStopping(false);
    }
  }, [running]);

  const stop = async () => {
    if (!info?.runId) return;
    setStopping(true);
    try {
      await api.stopRun(info.runId);
    } catch {
      setStopping(false);
    }
  };

  if (running) {
    // sedang berjalan → tombol stop: klik untuk menghentikan seluruh proses run ini
    return (
      <button
        type="button"
        data-stop
        disabled={stopping}
        onClick={(e) => {
          e.stopPropagation();
          stop();
        }}
        title={stopping ? "Menghentikan…" : "Hentikan run ini"}
        aria-label="Hentikan run"
        className="grid size-8 flex-none place-items-center rounded-full bg-danger text-white transition hover:brightness-110 disabled:opacity-60"
      >
        {stopping ? <Loader2 className="size-4 animate-spin" /> : <Square className="size-3.5 fill-current" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      data-run
      onClick={(e) => {
        e.stopPropagation();
        run(id);
      }}
      title={`Jalankan dari "${name}"`}
      aria-label={`Jalankan dari ${name}`}
      className="grid size-8 flex-none place-items-center rounded-full bg-success text-white transition hover:brightness-110"
    >
      <Play className="size-4 translate-x-px fill-current" />
    </button>
  );
}
