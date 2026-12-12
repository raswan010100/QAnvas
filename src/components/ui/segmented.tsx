import { cn } from "@/lib/utils";

/** Pilihan beberapa tombol bersebelahan (seperti radio). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-line" role="radiogroup">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn("min-h-9 flex-1 px-2 text-[13px] transition-colors", value === v ? "bg-accent text-white" : "bg-canvas text-ink hover:bg-line/40")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
