import { AGG_FNS, READ_MODES } from "@/shared/constants";
import type { ReadExtract } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function ExtractItem({ x, edit }: { x: ReadExtract; edit: (patch: Partial<ReadExtract>) => void }) {
  const input = (key: keyof ReadExtract, placeholder: string, mono = false) => (
    <Input mono={mono} value={x[key] ?? ""} placeholder={placeholder} aria-label={placeholder} onChange={(e) => edit({ [key]: e.target.value })} />
  );
  const mode = x.mode || "rows";

  return (
    <>
      <ItemLabel>Simpan ke variabel</ItemLabel>
      {input("var", "Nama variabel, misal total_file")}
      <Select value={mode} options={READ_MODES} onValueChange={(v) => edit({ mode: v })} aria-label="Cara ambil" />
      {mode === "cell" && <Row>{input("row", "Baris (1, 2, … / terakhir)")}{input("column", "Kolom (nama / huruf / nomor)")}</Row>}
      {mode === "lookup" && (
        <>
          <Row>{input("findColumn", "Cari di kolom")}{input("findValue", "Nilai dicari, boleh {{var}}")}</Row>
          {input("column", "Ambil kolom")}
        </>
      )}
      {mode === "agg" && (
        <Row>
          <Select value={x.fn || "sum"} options={AGG_FNS} onValueChange={(v) => edit({ fn: v })} aria-label="Fungsi" />
          {input("column", "Kolom")}
        </Row>
      )}
      {mode === "column" && input("column", "Kolom (nama / huruf / nomor)")}
      {mode === "after" && input("label", "Label, misal Total:")}
      {mode === "regex" && (<>{input("pattern", "No\\. Invoice: (INV-\\d+)", true)}<ItemLabel>Grup pertama ( … ) yang diambil; tanpa grup = seluruh kecocokan.</ItemLabel></>)}
      {mode === "contains" && input("text", "Teks yang dicari, misal LUNAS")}
      {mode === "json" && input("jsonPath", "data.summary.total", true)}
    </>
  );
}
