import type { SetVarItem } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemCard, ItemField } from "@/components/ui/item-card";
import { FormatButton } from "@/components/format/FormatButton";
import { PatternField } from "../generate/PatternField";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { setvarMeta } from "./meta";

function SetVarItemFields({ x, edit }: { x: SetVarItem; edit: (patch: Partial<SetVarItem>) => void }) {
  return (
    <>
      <ItemField label="Nama variabel">
        <Input mono value={x.var} placeholder="misal no_ref" onChange={(e) => edit({ var: e.target.value.trim() })} />
      </ItemField>
      <PatternField label="Nilai" value={x.value} columns={[]} perRow={false} onChange={(value) => edit({ value })} />
      <FormatButton value={x.fmt} onChange={(fmt) => edit({ fmt })} title={`Format {{${x.var || "variabel"}}}`} />
    </>
  );
}

export function SetvarForm({ data, update }: NodeFormProps<"setvar">) {
  const items = listEditor(update, "items");
  return (
    <>
      <NameField data={data} update={update} />
      <Section title="Variabel" actions={<CollapseAll items={data.items} onChange={items.collapseAll} />}>
        {data.items.map((x, i) => (
          <ItemCard key={i} title={`Variabel ${i + 1}`} accent={setvarMeta.color} onMove={(dir) => items.move(i, dir)} onRemove={() => items.remove(i)} collapsed={isCollapsed(x)} onToggle={() => items.toggle(i)} drag={{ group: "items", index: i, onMove: items.moveTo }} summary={summarize.setvar(x)}>
            <SetVarItemFields x={x} edit={(patch) => items.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => items.add({ var: "", value: "" })}>+ Variabel</Button>
      </Section>
    </>
  );
}
