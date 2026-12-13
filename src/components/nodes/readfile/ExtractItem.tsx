import { AGG_FNS, READ_MODES } from "@/shared/constants";
import type { ReadExtract } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";
import { FormatButton } from "@/components/format/FormatButton";
import { useSamples } from "@/components/format/useSamples";

export function ExtractItem({ x, edit }: { x: ReadExtract; edit: (patch: Partial<ReadExtract>) => void }) {
  const input = (key: Exclude<keyof ReadExtract, "fmt">, label: string, placeholder: string, mono = false, hint?: string) => (
    <ItemField label={label} hint={hint}>
      <Input mono={mono} value={x[key] ?? ""} placeholder={placeholder} onChange={(e) => edit({ [key]: e.target.value })} />
    </ItemField>
  );
  const mode = x.mode || "rows";
  // contoh dari run terakhir hanya dipakai kalau belum ada format (kalau sudah, isinya sudah terformat)
  const last = useSamples(x.fmt ? undefined : `{{${x.var}}}`);

  return (
    <>
      {input("var", "Simpan ke variabel", "misal total_file")}
      <ItemField label="Cara ambil">
        <Select value={mode} options={READ_MODES} onValueChange={(v) => edit({ mode: v })} />
      </ItemField>
      {mode === "cell" && <Row>{input("row", "Baris", "1, 2, … / terakhir")}{input("column", "Kolom", "nama / huruf / nomor")}</Row>}
      {mode === "lookup" && (
        <>
          <Row>{input("findColumn", "Cari di kolom", "misal no_rekening")}{input("findValue", "Nilai yang dicari", "boleh {{var}}")}</Row>
          {input("column", "Ambil nilai dari kolom", "misal nama")}
        </>
      )}
      {mode === "agg" && (
        <Row>
          <ItemField label="Fungsi">
            <Select value={x.fn || "sum"} options={AGG_FNS} onValueChange={(v) => edit({ fn: v })} />
          </ItemField>
          {input("column", "Kolom", "misal nominal")}
        </Row>
      )}
      {mode === "column" && input("column", "Kolom", "nama / huruf / nomor, misal nama")}
      {mode === "after" && input("label", "Label sebelum nilai", "misal Total:")}
      {mode === "regex" && input("pattern", "Pola regex", "No\\. Invoice: (INV-\\d+)", true, "Grup pertama ( … ) yang diambil; tanpa grup = seluruh kecocokan.")}
      {mode === "contains" && input("text", "Teks yang dicari", "misal LUNAS")}
      {mode === "json" && input("jsonPath", "Path JSON", "misal data.summary.total", true)}
      {mode !== "rows" && mode !== "contains" && (
        <FormatButton value={x.fmt} onChange={(fmt) => edit({ fmt })} title={`Format nilai {{${x.var || "variabel"}}}`} samples={last} />
      )}
    </>
  );
}
