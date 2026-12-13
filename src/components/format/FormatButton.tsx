"use client";
// Baris ringkas "Format  |desimal:2|pad:14  [Ubah…]" yang membuka jendela FormatDialog.
import { useState } from "react";
import { X } from "lucide-react";
import { describeSteps, formatSteps, type ValueFormat } from "@/shared/format";
import { FormatDialog } from "./FormatDialog";

export function FormatButton({ value, onChange, title, samples = [], label = "Format nilai" }: {
  value: ValueFormat | undefined;
  onChange: (fmt: ValueFormat | undefined) => void;
  /** judul jendela, misal "Format kolom NOMINAL" */
  title: string;
  samples?: string[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const steps = formatSteps(value);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[12px]">
      <span className="text-muted">{label}</span>
      {steps.length > 0 ? (
        <>
          <button type="button" onClick={() => setOpen(true)} className="min-w-0 truncate rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[11.5px] text-accent hover:bg-accent/20" title="Ubah format">
            {describeSteps(steps)}
          </button>
          <button type="button" onClick={() => onChange(undefined)} className="text-muted hover:text-danger" title="Hapus format" aria-label="Hapus format">
            <X className="size-3.5" />
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="text-accent hover:underline">+ Tambah format</button>
      )}
      {open && (
        <FormatDialog
          open
          title={title}
          value={value}
          samples={samples}
          onClose={() => setOpen(false)}
          onSave={(fmt) => {
            onChange(fmt);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
