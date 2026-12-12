import { cn } from "@/lib/utils";
import { inputClass } from "./input";

type Options = Record<string, string> | readonly string[];

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange"> {
  options?: Options;
  /** pilihan berkelompok: [[judul, {nilai: label}]] */
  groups?: [string, Record<string, string>][];
  onValueChange: (value: string) => void;
}

const entries = (o: Options) => (Array.isArray(o) ? o.map((v) => [v, v] as const) : Object.entries(o));

/** Select bawaan browser dengan gaya seragam. */
export function Select({ options, groups, onValueChange, className, children, ...props }: SelectProps) {
  return (
    <select className={cn(inputClass, "pr-7", className)} onChange={(e) => onValueChange(e.target.value)} {...props}>
      {children}
      {options && entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      {groups?.map(([label, opts]) => (
        <optgroup key={label} label={label}>
          {Object.entries(opts).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
