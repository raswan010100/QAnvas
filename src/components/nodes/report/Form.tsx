import type { ReportData } from "@/shared/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";

export function ReportForm({ data, update }: NodeFormProps<"report">) {
  const set = <K extends keyof ReportData>(key: K, value: ReportData[K]) => update((d) => void (d[key] = value));
  return (
    <>
      <NameField data={data} update={update} />
      <Field label="Judul report">
        <Input value={data.title} placeholder="kosong = nama workflow" onChange={(e) => set("title", e.target.value)} />
      </Field>
      <Field label="Nama file (tanpa ekstensi)">
        <Input value={data.fileName} placeholder="report" onChange={(e) => set("fileName", e.target.value)} />
      </Field>
      <Section title="Format">
        <Checkbox checked={data.html} onChange={(v) => set("html", v)}>
          <b>HTML</b>: dibuka di browser, bisa dibagikan sebagai satu file
        </Checkbox>
        <Checkbox checked={data.pdf} onChange={(v) => set("pdf", v)}>
          <b>PDF</b>: untuk dicetak atau dilampirkan
        </Checkbox>
      </Section>
      <Section title="Isi report">
        <Hint>Selalu berisi ringkasan run, hasil setiap kartu, detail kondisi Verify, dan screenshot Skenario.</Hint>
        <Checkbox checked={data.logs !== false} onChange={(v) => set("logs", v)}>Log setiap kartu</Checkbox>
        <Checkbox checked={!!data.vars} onChange={(v) => set("vars", v)}>Daftar variabel di akhir run</Checkbox>
      </Section>
      <Hint>
        Kartu ini selalu dijalankan <b>paling akhir</b>, juga saat ada kartu yang gagal. Boleh disambung di mana saja atau tidak disambung.
        File report ada di hasil run (data/runs/&lt;runId&gt;/); link-nya muncul di log.
      </Hint>
    </>
  );
}
