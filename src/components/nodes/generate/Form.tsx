import { COLUMN_KINDS, CSV_DELIMITERS } from "@/shared/constants";
import type { ColumnKind } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { DestinationFields } from "../shared/DestinationFields";
import { listEditor } from "../shared/list";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { ColumnFields } from "./ColumnFields";
import { DataPreview } from "./DataPreview";
import { generateMeta } from "./meta";

export function GenerateForm({ data, update }: NodeFormProps<"generate">) {
  const cols = listEditor(update, "columns");
  const set = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => update((d) => void (d[key] = value));

  return (
    <>
      <NameField data={data} update={update} />
      <Field group label="Format">
        <Segmented value={data.format} options={[["csv", "CSV"], ["xlsx", "XLSX"], ["pdf", "PDF"]]} onChange={(v) => set("format", v)} />
      </Field>
      <Field label="Nama file (tanpa ekstensi)">
        <Input value={data.fileName} placeholder="data-uji" onChange={(e) => set("fileName", e.target.value)} />
      </Field>
      {data.format === "csv" && (
        <>
          <Field label="Pemisah">
            <Select value={data.csvDelimiter} options={CSV_DELIMITERS} onValueChange={(v) => set("csvDelimiter", v as never)} />
          </Field>
          <Checkbox checked={data.bom} onChange={(v) => set("bom", v)}>Tambahkan BOM UTF-8 (agar Excel membaca huruf khusus)</Checkbox>
        </>
      )}
      {data.format === "xlsx" && (
        <Field label="Nama sheet"><Input value={data.sheetName} placeholder="Data" onChange={(e) => set("sheetName", e.target.value)} /></Field>
      )}
      {data.format === "pdf" && (
        <Field label="Judul PDF (opsional)"><Input value={data.pdfTitle} placeholder="Laporan data uji" onChange={(e) => set("pdfTitle", e.target.value)} /></Field>
      )}
      <Checkbox checked={data.header !== false} onChange={(v) => set("header", v)}>Baris pertama berisi nama kolom</Checkbox>

      <Section title="Isi data">
        <Field group>
          <Segmented value={data.mode} options={[["columns", "Atur kolom"], ["manual", "Isi manual"]]} onChange={(v) => set("mode", v)} />
        </Field>
        {data.mode === "manual" ? (
          <Field label="Tempel dari Excel atau tulis CSV. Baris pertama = nama kolom.">
            <Textarea mono className="min-h-36" spellCheck={false} value={data.manual} placeholder={"email;password;role\nadmin@contoh.id;Rahasia123;admin"} onChange={(e) => set("manual", e.target.value)} />
          </Field>
        ) : (
          <>
            <Row cols="1fr 1fr 1fr">
              <Field label="Jumlah baris"><Input type="number" value={data.rows} onChange={(e) => set("rows", e.target.value)} /></Field>
              <Field label="Seed"><Input value={data.seed} placeholder="acak" onChange={(e) => set("seed", e.target.value)} /></Field>
              <Field label="Negatif %"><Input type="number" value={data.badPct} onChange={(e) => set("badPct", e.target.value)} /></Field>
            </Row>
            <Hint>Seed yang sama = data yang sama setiap run. Negatif % = persentase baris yang salah satu nilainya dirusak (kosong, teks sangat panjang, karakter aneh) untuk menguji validasi.</Hint>
            {data.columns.map((c, i) => (
              <ItemCard key={i} title={`Kolom ${i + 1}`} accent={generateMeta.color} onMove={(dir) => cols.move(i, dir)} onRemove={() => cols.remove(i)}>
                <Input className="font-semibold" value={c.name} placeholder="nama kolom" aria-label="Nama kolom" onChange={(e) => cols.edit(i, { name: e.target.value })} />
                <Select value={c.kind} options={COLUMN_KINDS} onValueChange={(v) => cols.edit(i, { kind: v as ColumnKind })} aria-label="Jenis isi" />
                <ColumnFields col={c} previous={data.columns.slice(0, i).map((x) => x.name)} edit={(patch) => cols.edit(i, patch)} />
              </ItemCard>
            ))}
            <Button onClick={() => cols.add({ name: `kolom${data.columns.length + 1}`, kind: "fixed", value: "" })}>+ Kolom</Button>
          </>
        )}
        <DataPreview data={data} />
      </Section>

      <Section title="Simpan ke">
        <DestinationFields data={data} update={update} />
      </Section>
    </>
  );
}
