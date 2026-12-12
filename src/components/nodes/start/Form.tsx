import { Hint } from "@/components/ui/field";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";

export function StartForm({ data, update }: NodeFormProps<"start">) {
  return (
    <>
      <NameField data={data} update={update} />
      <Hint>Run dimulai dari kartu ini, lalu mengikuti sambungan.</Hint>
    </>
  );
}
