"use client";
import { memo } from "react";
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
        <div className="min-w-0">
          <b className="block truncate font-display text-sm font-semibold">{node.data.name}</b>
          <span className="block truncate text-xs text-muted">{meta.summary(node.data as never)}</span>
        </div>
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
