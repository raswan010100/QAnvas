"use client";
// Kotak "Ulangi" di kanvas: bingkai yang bisa diubah ukurannya; kartu yang diletakkan di dalamnya diulang.
// Hanya kepala bingkai (judul) dan pegangan ukuran yang bisa diklik: area dalamnya tembus, jadi kartu bisa
// diseret masuk/keluar dan kanvas tetap bisa digeser dari dalam bingkai.
import { memo } from "react";
import { NODE_METAS } from "@/components/nodes/metas";
import { problems } from "@/shared/validate";
import { LOOP_HEADER, loopSize } from "@/shared/loop";
import type { LoopProgress, NodeStatus, WorkflowNode } from "@/shared/types";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<NodeStatus, string> = {
  running: "border-warning ring-4 ring-warning/25",
  ok: "border-success",
  failed: "border-danger ring-4 ring-danger/15",
};

export const LoopFrame = memo(function LoopFrame({
  node,
  selected,
  status,
  progress,
  count,
  nested = false,
}: {
  node: WorkflowNode<"loop">;
  selected: boolean;
  status?: NodeStatus;
  progress?: LoopProgress;
  /** jumlah kartu di dalam bingkai */
  count: number;
  /** bersarang dengan kotak lain (belum didukung) */
  nested?: boolean;
}) {
  const meta = NODE_METAS.loop;
  const Icon = meta.icon;
  const { w, h } = loopSize(node);
  const issues = [...(nested ? ["kotak di dalam kotak belum didukung"] : []), ...problems(node)];
  const label = progress
    ? progress.until
      ? `percobaan ${progress.i}/${progress.n}`
      : `${progress.i}/${progress.n} · ${progress.passed} lulus${progress.failed ? ` · ${progress.failed} gagal` : ""}`
    : null;

  return (
    <div
      data-loop={node.id}
      className={cn(
        "pointer-events-none absolute rounded-2xl border-2 border-dashed border-[#0e7490]/60 bg-[#0e7490]/[0.04]",
        selected && "border-solid border-accent ring-[3px] ring-accent/20",
        status && STATUS_CLASS[status],
      )}
      style={{ left: node.position.x, top: node.position.y, width: w, height: h }}
    >
      <div
        data-node={node.id}
        title="Seret untuk memindahkan kotak beserta isinya"
        className="pointer-events-auto absolute inset-x-0 top-0 flex cursor-move select-none items-center gap-2.5 rounded-t-[14px] border-b border-dashed border-[#0e7490]/40 bg-panel/90 px-3"
        style={{ height: LOOP_HEADER }}
      >
        <Port side="in" />
        <Port side="out" />
        <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: meta.color }}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate font-display text-sm font-semibold">{node.data.name}</b>
          <span className="block truncate text-xs text-muted">
            {issues.length ? <span className="text-danger">⚠ {issues[0]}</span> : meta.summary(node.data)}
            {!issues.length && ` · ${count} kartu`}
          </span>
        </div>
        {label && (
          <span
            className={cn(
              "flex-none rounded-full px-2 py-0.5 text-[11.5px] font-medium",
              progress?.failed ? "bg-danger/12 text-danger" : status === "ok" ? "bg-success/15 text-success" : "bg-warning/20",
            )}
          >
            {label}
          </span>
        )}
      </div>
      {count === 0 && (
        <div className="absolute inset-x-0 bottom-0 grid place-items-center text-[12.5px] text-muted" style={{ top: LOOP_HEADER }}>
          Seret kartu ke dalam bingkai ini untuk mengulanginya
        </div>
      )}
      <span
        data-resize={node.id}
        title="Tarik untuk mengubah ukuran"
        className="pointer-events-auto absolute -bottom-1 -right-1 size-4 cursor-nwse-resize rounded-br-2xl border-b-[3px] border-r-[3px] border-[#0e7490]/70"
      />
    </div>
  );
});

function Port({ side }: { side: "in" | "out" }) {
  return (
    <span
      data-port={side}
      title={side === "out" ? "Tarik ke kartu sesudah kotak" : "Masukan dari kartu sebelumnya"}
      className={cn(
        "absolute top-[22px] size-4 cursor-crosshair rounded-full border-[2.5px] border-muted bg-panel hover:border-accent hover:bg-accent",
        side === "in" ? "-left-[9px]" : "-right-[9px]",
      )}
    />
  );
}
