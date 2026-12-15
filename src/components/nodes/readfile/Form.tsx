import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { Segmented } from "@/components/ui/segmented";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { ExtractItem } from "./ExtractItem";
import { readfileMeta } from "./meta";

export function ReadFileForm({ data, update }: NodeFormProps<"readfile">) {
  const extracts = listEditor(update, "extracts");
  return (
    <>
      <NameField data={data} update={update} />
      <Section title="File">
        <Field group>
          <Segmented value={data.source} options={[["previous", "Kartu sebelumnya"], ["path", "Path file"]]} onChange={(v) => update((d) => void (d.source = v))} />
        </Field>
        {data.source === "path" ? (
          <Field label="Path file">
            <Input value={data.path} placeholder="/Users/nama/Downloads/laporan.xlsx" onChange={(e) => update((d) => void (d.path = e.target.value))} />
          </Field>
        ) : (
          <Hint>File terakhir dari Download, Generate, Database (simpan hasil), atau Skenario “Klik &amp; download”.</Hint>
        )}
        <Checkbox checked={data.header !== false} onChange={(v) => update((d) => void (d.header = v))}>CSV/XLSX: baris pertama berisi nama kolom</Checkbox>
        <Field label="Sheet XLSX (kosong = sheet pertama)">
          <Input value={data.sheet} placeholder="Sheet1" onChange={(e) => update((d) => void (d.sheet = e.target.value))} />
        </Field>
      </Section>
      <Section title="Ambil nilai ke variabel" actions={<CollapseAll items={data.extracts} onChange={extracts.collapseAll} />}>
        {data.extracts.map((x, i) => (
          <ItemCard key={i} title={`Nilai ${i + 1}`} accent={readfileMeta.color} onMove={(dir) => extracts.move(i, dir)} onRemove={() => extracts.remove(i)} collapsed={isCollapsed(x)} onToggle={() => extracts.toggle(i)} drag={{ group: "extracts", index: i, onMove: extracts.moveTo }} summary={summarize.extract(x)}>
            <ExtractItem x={x} edit={(patch) => extracts.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => extracts.add({ var: "", mode: "cell", row: "1", column: "" })}>+ Ambil nilai</Button>
      </Section>
    </>
  );
}
