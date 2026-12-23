import { Button } from "@/components/ui/button";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ItemCard } from "@/components/ui/item-card";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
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
      <Checkbox checked={!!data.show} onChange={(v) => update((d) => void (d.show = v))}>
        <b>Tampilkan browser</b> saat skenario berjalan (matikan = berjalan tersembunyi / headless)
      </Checkbox>
      {data.show && (
        <>
          <Field label="Kecepatan">
            <Select
              value={data.speed ?? "normal"}
              options={{ normal: "Normal", slow: "Pelan (jeda 0,5 dtk per langkah)", slower: "Sangat pelan (jeda 1,5 dtk per langkah)" }}
              onValueChange={(v) => update((d) => void (d.speed = v as typeof d.speed))}
            />
          </Field>
          <Hint>Jendela browser muncul di komputer yang menjalankan QAnvas (npm run dev), dan elemen yang sedang diproses diberi sorotan.</Hint>
        </>
      )}
      <Field label="Screenshot otomatis">
        <Select
          value={data.shots ?? "end"}
          options={{ end: "Di akhir skenario (dan saat gagal)", each: "Setiap langkah (dan saat gagal)", fail: "Hanya saat gagal" }}
          onValueChange={(v) => update((d) => void (d.shots = v as typeof d.shots))}
        />
      </Field>
      <Hint>Screenshot untuk langkah tertentu saja bisa dipilih di setiap langkah (“Screenshot setelah langkah ini”).</Hint>
      <Section title="Langkah" actions={<CollapseAll items={data.steps} onChange={steps.collapseAll} />}>
        {data.steps.map((s, i) => (
          <ItemCard key={i} title={s.label?.trim() ? `#${i + 1} · ${s.label.trim()}` : `#${i + 1}`} accent={scenarioMeta.color} onMove={(dir) => steps.move(i, dir)} onRemove={() => steps.remove(i)} collapsed={isCollapsed(s)} onToggle={() => steps.toggle(i)} drag={{ group: "steps", index: i, onMove: steps.moveTo }} summary={summarize.step(s)}>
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
