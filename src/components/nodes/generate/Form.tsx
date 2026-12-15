import { COLUMN_KINDS, CSV_DELIMITERS, WHEN_SHORT } from "@/shared/constants";
import type { ColumnKind, GenerateData, WhenShort } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemCard, ItemField } from "@/components/ui/item-card";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { DestinationFields } from "../shared/DestinationFields";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { ColumnFields } from "./ColumnFields";
import { DataPreview } from "./DataPreview";
import { ColumnFormat } from "./ColumnFormat";
import { ColumnsFromFile } from "./ColumnsFromFile";
import { MapFromVariable } from "./MapFromVariable";
import { generateMeta } from "./meta";
import { useTableVars } from "./vars";

/** Nama variabel yang dipakai kolom "Dari variabel" dan {{variabel.kolom}} di Teks / pola. */
function usedVars(data: GenerateData) {
  const names = new Set<string>();
  for (const c of data.columns) {
    if (c.kind === "var" && c.varName) names.add(c.varName);
    if (c.kind === "pattern" || c.kind === "fixed") for (const m of String(c.value ?? "").matchAll(/\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\.[A-Za-z0-9_][A-Za-z0-9_ -]*\s*(?:\|[^{}]*)?\}\}/g)) names.add(m[1]);
  }
  return [...names];
}

export function GenerateForm({ data, update }: NodeFormProps<"generate">) {
  const cols = listEditor(update, "columns");
  const set = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => update((d) => void (d[key] = value));
  const tables = useTableVars();
  const used = usedVars(data);
  const byVar = data.rowsMode === "var";
  const rowsVar = tables.find((t) => t.name === data.rowsFrom);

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
            <Field group label="Jumlah baris">
              <Segmented
                value={byVar ? "var" : "fixed"}
                options={[["fixed", "Angka tetap"], ["var", "Ikuti data variabel"]]}
                onChange={(v) => update((d) => {
                  d.rowsMode = v;
                  if (v === "var" && !d.rowsFrom) d.rowsFrom = used[0] ?? tables[0]?.name ?? "";
                })}
              />
            </Field>
            <Row cols="1fr 1fr 1fr">
              {byVar ? (
                <Field label="Variabel">
                  <Input mono list="generate-rows-vars" value={data.rowsFrom ?? ""} placeholder="nasabah" onChange={(e) => set("rowsFrom", e.target.value.trim())} />
                  <datalist id="generate-rows-vars">
                    {[...new Set([...used, ...tables.map((t) => t.name)])].map((n) => <option key={n} value={n} />)}
                  </datalist>
                </Field>
              ) : (
                <Field label="Jumlah"><Input type="number" value={data.rows} onChange={(e) => set("rows", e.target.value)} /></Field>
              )}
              <Field label="Seed"><Input value={data.seed} placeholder="acak" onChange={(e) => set("seed", e.target.value)} /></Field>
              <Field label="Negatif %"><Input type="number" value={data.badPct} onChange={(e) => set("badPct", e.target.value)} /></Field>
            </Row>
            {byVar && (
              <Hint>
                Jumlah baris file = jumlah data di {"{{"}{data.rowsFrom || "variabel"}{"}}"} saat run
                {rowsVar ? ` (run terakhir: ${rowsVar.count} baris).` : "."}
              </Hint>
            )}
            {(used.length > 0 || byVar) && (
              <Field label="Jika data variabel kurang dari jumlah baris">
                <Select value={data.whenShort ?? "blank"} options={WHEN_SHORT} onValueChange={(v) => set("whenShort", v as WhenShort)} />
              </Field>
            )}
            <Hint>Seed yang sama = data yang sama setiap run. Negatif % = persentase baris yang salah satu nilainya dirusak (kosong, teks sangat panjang, karakter aneh) untuk menguji validasi.</Hint>
            <div className="mb-1.5 flex justify-end"><CollapseAll items={data.columns} onChange={cols.collapseAll} /></div>
            {data.columns.map((c, i) => (
              <ItemCard key={i} title={`Kolom ${i + 1}`} accent={generateMeta.color} onMove={(dir) => cols.move(i, dir)} onRemove={() => cols.remove(i)} collapsed={isCollapsed(c)} onToggle={() => cols.toggle(i)} drag={{ group: "columns", index: i, onMove: cols.moveTo }} summary={summarize.column(c)}>
                <ItemField label="Nama kolom (judul di file)">
                  <Input className="font-semibold" value={c.name} placeholder="misal no_rekening" onChange={(e) => cols.edit(i, { name: e.target.value })} />
                </ItemField>
                <ItemField label="Jenis isi">
                  <Select value={c.kind === "fixed" ? "pattern" : c.kind} options={COLUMN_KINDS} onValueChange={(v) => cols.edit(i, { kind: v as ColumnKind })} />
                </ItemField>
                <ColumnFields col={c} previous={data.columns.slice(0, i).map((x) => x.name)} edit={(patch) => cols.edit(i, patch)} />
                {c.kind !== "date" && <ColumnFormat col={c} edit={(patch) => cols.edit(i, patch)} />}
              </ItemCard>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => cols.add({ name: `kolom${data.columns.length + 1}`, kind: "pattern", value: "" })}>+ Kolom</Button>
              <MapFromVariable update={update} />
              <ColumnsFromFile count={data.columns.length} update={update} />
            </div>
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
