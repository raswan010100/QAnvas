"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import { NODE_METAS } from "@/components/nodes/metas";
import type { NodeType } from "@/shared/types";

const key = (type: NodeType) => `qaflow.help.${type}`;

/** Kotak "Cara pakai" di atas form kartu. Terbuka secara bawaan; kalau ditutup, diingat per jenis kartu. */
export function CardHelp({ type }: { type: NodeType }) {
  const meta = NODE_METAS[type];
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key(type)) !== "closed";
    } catch {
      return true;
    }
  });

  function toggle(e: React.SyntheticEvent<HTMLDetailsElement>) {
    const next = e.currentTarget.open;
    setOpen(next);
    try {
      localStorage.setItem(key(type), next ? "open" : "closed");
    } catch {}
  }

  return (
    <details
      open={open}
      onToggle={toggle}
      className="mb-4 rounded-xl border px-3 py-2 text-[12.5px]"
      style={{ borderColor: `${meta.color}55`, background: `${meta.color}0d` }}
    >
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium" style={{ color: meta.color }}>
        <Info className="size-3.5" /> Cara pakai
      </summary>
      <p className="mt-1.5">{meta.help.what}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted">
        {meta.help.tips.map((t) => <li key={t} className="break-words [overflow-wrap:anywhere]">{t}</li>)}
      </ul>
    </details>
  );
}
