import { Button } from "@/components/ui/button";
import { Field, Section } from "@/components/ui/field";
import { ItemCard } from "@/components/ui/item-card";
import { Segmented } from "@/components/ui/segmented";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { ConditionItem } from "./ConditionItem";
import { verifyMeta } from "./meta";

export function VerifyForm({ data, update }: NodeFormProps<"verify">) {
  const conds = listEditor(update, "conditions");
  return (
    <>
      <NameField data={data} update={update} />
      <Field group label="Gabungan kondisi">
        <Segmented value={data.combine} options={[["all", "Semua harus lolos"], ["any", "Salah satu cukup"]]} onChange={(v) => update((d) => void (d.combine = v))} />
      </Field>
      <Field group label="Kalau gagal">
        <Segmented value={data.onFail} options={[["stop", "Hentikan run"], ["continue", "Catat lalu lanjut"]]} onChange={(v) => update((d) => void (d.onFail = v))} />
      </Field>
      <Section title="Kondisi" actions={<CollapseAll items={data.conditions} onChange={conds.collapseAll} />}>
        {data.conditions.map((c, i) => (
          <ItemCard key={i} title={`Kondisi ${i + 1}`} accent={verifyMeta.color} onMove={(dir) => conds.move(i, dir)} onRemove={() => conds.remove(i)} collapsed={isCollapsed(c)} onToggle={() => conds.toggle(i)} drag={{ group: "conditions", index: i, onMove: conds.moveTo }} summary={summarize.condition(c)}>
            <ConditionItem c={c} edit={(patch) => conds.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => conds.add({ left: "", op: "eq", right: "", trim: true })}>+ Kondisi</Button>
      </Section>
    </>
  );
}
