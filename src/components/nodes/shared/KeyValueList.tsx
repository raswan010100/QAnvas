// Daftar pasangan nama–nilai (header, field form, …) dengan tombol tambah dan hapus.
import { X } from "lucide-react";
import type { KeyValue } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function KeyValueList({ items, onChange, keyPlaceholder, valuePlaceholder, addLabel, keyLabel = "Nama", valueLabel = "Nilai" }: {
  items: KeyValue[];
  onChange: (items: KeyValue[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  keyLabel?: string;
  valueLabel?: string;
}) {
  const set = (i: number, patch: Partial<KeyValue>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <div className="mb-3 space-y-1.5">
      {items.length > 0 && (
        // judul kolom, supaya tetap jelas setelah isian terisi
        <div className="flex gap-1.5 text-[11.5px] font-medium text-muted">
          <span className="w-[42%]">{keyLabel}</span>
          <span className="flex-1">{valueLabel}</span>
          <span className="w-9 flex-none" />
        </div>
      )}
      {items.map((it, i) => (
        <div key={i} className="flex gap-1.5">
          <Input mono className="w-[42%]" value={it.key} placeholder={keyPlaceholder} aria-label={keyLabel} onChange={(e) => set(i, { key: e.target.value })} />
          <Input mono value={it.value} placeholder={valuePlaceholder} aria-label={valueLabel} onChange={(e) => set(i, { value: e.target.value })} />
          <Button size="icon" variant="danger" className="h-9 w-9 flex-none" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Hapus baris">
            <X className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button size="sm" onClick={() => onChange([...items, { key: "", value: "" }])}>{addLabel}</Button>
    </div>
  );
}
