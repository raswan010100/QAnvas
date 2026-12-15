import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Label + isian + keterangan opsional.
 * group: untuk isian berisi beberapa tombol (Segmented); dibungkus <div role="group"> bukan <label>.
 */
export function Field({ label, hint, group, className, children }: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  group?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const caption = label && (
    <span id={id} className="mb-1 block text-[12.5px] font-medium text-muted">{label}</span>
  );
  const note = hint && <span className="mt-1 block text-xs text-muted">{hint}</span>;
  if (group) {
    return (
      <div role="group" aria-labelledby={label ? id : undefined} className={cn("mb-3 block", className)}>
        {caption}{children}{note}
      </div>
    );
  }
  return (
    <label className={cn("mb-3 block", className)}>
      {caption}{children}{note}
    </label>
  );
}

/** Beberapa isian dalam satu baris. */
export function Row({ cols = "1fr 1fr", children, className }: { cols?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-2", className)} style={{ gridTemplateColumns: cols }}>
      {children}
    </div>
  );
}

/** Judul bagian di panel properti. */
export function Section({ title, actions, children }: { title: string; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="font-display text-[13px] font-semibold text-muted">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Teks bantuan kecil. */
export function Hint({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "danger" | "success" }) {
  const color = { muted: "text-muted", danger: "text-danger", success: "text-success" }[tone];
  return <p className={cn("-mt-1 mb-3 text-xs", color)}>{children}</p>;
}
