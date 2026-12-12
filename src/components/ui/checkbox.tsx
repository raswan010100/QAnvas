export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="mb-3 flex cursor-pointer items-start gap-2 text-[13px]">
      <input type="checkbox" className="mt-0.5 size-4 flex-none accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
