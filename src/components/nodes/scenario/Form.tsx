import { Button } from "@/components/ui/button";
import { Field, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { listEditor } from "../shared/list";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { scenarioMeta } from "./meta";
import { StepItem } from "./StepItem";

export function ScenarioForm({ data, update }: NodeFormProps<"scenario">) {
  const steps = listEditor(update, "steps");
  return (
    <>
      <NameField data={data} update={update} />
      <Field label="URL awal">
        <Input type="url" value={data.url} placeholder="https://…" onChange={(e) => update((d) => void (d.url = e.target.value))} />
      </Field>
      <Section title="Langkah">
        {data.steps.map((s, i) => (
          <ItemCard key={i} title={`#${i + 1}`} accent={scenarioMeta.color} onMove={(dir) => steps.move(i, dir)} onRemove={() => steps.remove(i)}>
            <StepItem step={s} edit={(patch) => steps.edit(i, patch)} />
          </ItemCard>
        ))}
        <div className="flex flex-wrap gap-1.5">
          <Button onClick={() => steps.add({ action: "click", xpath: "", value: "" })}>+ XPath</Button>
          <Button onClick={() => steps.add({ action: "open", xpath: "", value: "" })}>+ URL</Button>
          <Button onClick={() => steps.add({ action: "get", xpath: "", value: "", prop: "text", var: "" })}>+ Ambil nilai</Button>
        </div>
      </Section>
    </>
  );
}
