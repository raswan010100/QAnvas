// Isian khusus per jenis kolom di kartu Generate File.
import { DATE_FORMATS, FAKE_TYPES } from "@/shared/constants";
import type { GenColumn } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function ColumnFields({ col, edit }: { col: GenColumn; edit: (patch: Partial<GenColumn>) => void }) {
  const input = (key: keyof GenColumn, placeholder: string, type = "text") => (
    <Input type={type} value={String(col[key] ?? "")} placeholder={placeholder} aria-label={placeholder} onChange={(e) => edit({ [key]: e.target.value })} />
  );

  switch (col.kind) {
    case "fixed":
      return input("value", "Nilai, misal: Aktif");
    case "seq":
      return (<><Row>{input("start", "Mulai dari", "number")}{input("step", "Langkah", "number")}</Row><ItemLabel>Mulai dari · Langkah</ItemLabel></>);
    case "pattern":
      return (<>{input("value", "INV-{urut}-{tahun}")}<ItemLabel>Token: {"{urut} {tahun} {bulan} {hari} {acak:4}"} atau {"{nama kolom sebelumnya}"}</ItemLabel></>);
    case "fake":
      return <Select value={col.fake || "name"} options={FAKE_TYPES} onValueChange={(v) => edit({ fake: v })} aria-label="Jenis data" />;
    case "number":
      return (<><Row cols="1fr 1fr 1fr">{input("min", "Min", "number")}{input("max", "Max", "number")}{input("dec", "Desimal", "number")}</Row><ItemLabel>Min · Max · Jumlah desimal</ItemLabel></>);
    case "date":
      return (
        <>
          <Row>{input("from", "Dari", "date")}{input("to", "Sampai", "date")}</Row>
          <ItemLabel>Dari · Sampai (kosong = tahun ini)</ItemLabel>
          <Select value={col.format || DATE_FORMATS[0]} options={DATE_FORMATS} onValueChange={(v) => edit({ format: v })} aria-label="Format tanggal" />
        </>
      );
    case "list":
      return input("value", "Pisahkan dengan koma: A, B, C");
  }
}
