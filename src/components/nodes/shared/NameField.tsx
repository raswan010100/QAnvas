import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Update } from "../types";

/** Isian nama kartu, ada di setiap kartu. */
export function NameField<D extends { name: string }>({ data, update }: { data: D; update: Update<D> }) {
  return (
    <Field label="Nama kartu">
      <Input value={data.name} onChange={(e) => update((d) => void (d.name = e.target.value))} />
    </Field>
  );
}
