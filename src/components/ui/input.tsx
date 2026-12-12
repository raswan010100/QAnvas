import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-sm text-ink placeholder:text-muted/70 min-h-9";

export function Input({ className, mono, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }) {
  return <input className={cn(inputClass, mono && "font-mono text-[12.5px]", className)} {...props} />;
}

export function Textarea({ className, mono, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return <textarea className={cn(inputClass, "min-h-24 resize-y", mono && "font-mono text-[12.5px] leading-relaxed", className)} {...props} />;
}
