import { DATE_FORMATS, NO_RIGHT, NUMERIC_OPS, OPS, OP_GROUPS } from "@/shared/constants";
import type { VerifyCondition } from "@/shared/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { FormatButton } from "@/components/format/FormatButton";
import { useSamples } from "@/components/format/useSamples";
import { Select } from "@/components/ui/select";

const RIGHT_PLACEHOLDER: Record<string, string> = {
  between: "10..20",
  inList: "Jakarta, Bandung atau {{daftar}}",
  notInList: "nilai1, nilai2",
  colorEq: "merah / #d92d4a",
  regex: "^INV-\\d+$",
  lenEq: "Angka",
  countEq: "Angka",
};
const groups = OP_GROUPS.map(([label, ops]) => [label, Object.fromEntries(ops.map((o) => [o, OPS[o]]))] as [string, Record<string, string>]);

export function ConditionItem({ c, edit }: { c: VerifyCondition; edit: (patch: Partial<VerifyCondition>) => void }) {
  const leftSamples = useSamples(c.left);
  const rightSamples = useSamples(c.right);
  const hasOptions = c.numberOnly || c.ignoreCase || Number(c.tolerance) || c.trim === false || (c.numFormat && c.numFormat !== "auto");
  return (
    <>
      <ItemField label="Nilai kiri (yang dicek)">
        <Input mono value={c.left} placeholder="misal {{harga_ui}}" onChange={(e) => edit({ left: e.target.value })} />
      </ItemField>
      <FormatButton label="Format kiri" value={c.fmtLeft} onChange={(fmtLeft) => edit({ fmtLeft })} title="Format nilai kiri sebelum dibandingkan" samples={leftSamples} />
      <ItemField label="Operator">
        <Select value={c.op} groups={groups} onValueChange={(v) => edit({ op: v })} />
      </ItemField>
      {!NO_RIGHT.includes(c.op) && (
        <ItemField label="Nilai kanan (pembanding)">
          <Input mono value={c.right} placeholder={`misal ${RIGHT_PLACEHOLDER[c.op] || "{{harga_db}} atau nilai tetap"}`} onChange={(e) => edit({ right: e.target.value })} />
        </ItemField>
      )}
      {!NO_RIGHT.includes(c.op) && (
        <FormatButton label="Format kanan" value={c.fmtRight} onChange={(fmtRight) => edit({ fmtRight })} title="Format nilai kanan sebelum dibandingkan" samples={rightSamples} />
      )}
      {c.op === "isDate" && (
        <ItemField label="Format tanggal">
          <Select value={c.dateFormat || ""} options={DATE_FORMATS} onValueChange={(v) => edit({ dateFormat: v })}>
            <option value="">Format bebas</option>
          </Select>
        </ItemField>
      )}
      <details className="pt-1 text-[12.5px]" open={Boolean(hasOptions)}>
        <summary className="cursor-pointer text-muted">Opsi pembanding</summary>
        <div className="pt-2">
          <Checkbox checked={Boolean(c.ignoreCase)} onChange={(v) => edit({ ignoreCase: v })}>Abaikan huruf besar/kecil</Checkbox>
          <Checkbox checked={c.trim !== false} onChange={(v) => edit({ trim: v })}>Rapikan spasi</Checkbox>
          {!NUMERIC_OPS.includes(c.op) && (
            <Checkbox checked={Boolean(c.numberOnly)} onChange={(v) => edit({ numberOnly: v })}>Ambil angka saja (Rp 1.250.000 → 1250000)</Checkbox>
          )}
          <Row>
            <ItemField label="Format angka">
              <Select
                value={c.numFormat || "auto"}
                options={{ auto: "Otomatis", id: "Indonesia (1.234,56)", en: "Internasional (1,234.56)" }}
                onValueChange={(v) => edit({ numFormat: v as VerifyCondition["numFormat"] })}
              />
            </ItemField>
            <ItemField label="Toleransi ±">
              <Input type="number" step="any" value={c.tolerance ?? ""} placeholder="misal 0.01" onChange={(e) => edit({ tolerance: e.target.value })} />
            </ItemField>
          </Row>
        </div>
      </details>
    </>
  );
}
