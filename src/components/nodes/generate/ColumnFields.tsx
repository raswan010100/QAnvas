// Isian khusus per jenis kolom di kartu Generate File.
import { DATE_FORMATS, FAKE_TYPES } from "@/shared/constants";
import { PatternField } from "./PatternField";
import { VarColumnFields } from "./VarColumnFields";
import type { GenColumn } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function ColumnFields({ col, previous, edit }: {
  col: GenColumn;
  /** nama kolom di atas kolom ini (boleh dirujuk di Pola) */
  previous: string[];
  edit: (patch: Partial<GenColumn>) => void;
}) {
  const input = (key: keyof GenColumn, label: string, placeholder = "", type = "text") => (
    <ItemField label={label}>
      <Input type={type} value={String(col[key] ?? "")} placeholder={placeholder} onChange={(e) => edit({ [key]: e.target.value })} />
    </ItemField>
  );

  switch (col.kind) {
    case "fixed":
      return input("value", "Nilai (sama di setiap baris)", "misal Aktif");
    case "seq":
      return <Row>{input("start", "Mulai dari", "1", "number")}{input("step", "Langkah", "1", "number")}</Row>;
    case "pattern":
      return <PatternField value={String(col.value ?? "")} columns={previous} onChange={(value) => edit({ value })} />;
    case "fake":
      return (
        <ItemField label="Jenis data">
          <Select value={col.fake || "name"} options={FAKE_TYPES} onValueChange={(v) => edit({ fake: v })} />
        </ItemField>
      );
    case "number":
      return <Row cols="1fr 1fr 1fr">{input("min", "Min", "0", "number")}{input("max", "Max", "1000", "number")}{input("dec", "Desimal", "0", "number")}</Row>;
    case "date":
      return (
        <>
          <Row>{input("from", "Dari tanggal", "", "date")}{input("to", "Sampai tanggal", "", "date")}</Row>
          <ItemField label="Format tanggal" hint="Tanggal dikosongkan = tahun ini.">
            <Select value={col.format || DATE_FORMATS[0]} options={DATE_FORMATS} onValueChange={(v) => edit({ format: v })} />
          </ItemField>
        </>
      );
    case "list":
      return input("value", "Pilihan (pisahkan dengan koma)", "misal Jakarta, Bandung, Surabaya");
    case "var":
      return <VarColumnFields col={col} edit={edit} />;
  }
}
