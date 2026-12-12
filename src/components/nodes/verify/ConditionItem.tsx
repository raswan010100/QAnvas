import { DATE_FORMATS, NO_RIGHT, NUMERIC_OPS, OPS, OP_GROUPS } from "@/shared/constants";
import type { VerifyCondition } from "@/shared/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
  const hasOptions = c.numberOnly || c.ignoreCase || Number(c.tolerance) || c.trim === false || (c.numFormat && c.numFormat !== "auto");
  return (
    <>
      <Input mono value={c.left} placeholder="{{harga_ui}}" aria-label="Nilai kiri" onChange={(e) => edit({ left: e.target.value })} />
      <Select value={c.op} groups={groups} onValueChange={(v) => edit({ op: v })} aria-label="Operator" />
      {!NO_RIGHT.includes(c.op) && (
        <Input mono value={c.right} placeholder={RIGHT_PLACEHOLDER[c.op] || "{{harga_db}} atau nilai tetap"} aria-label="Nilai kanan" onChange={(e) => edit({ right: e.target.value })} />
      )}
      {c.op === "isDate" && (
        <Select value={c.dateFormat || ""} options={DATE_FORMATS} onValueChange={(v) => edit({ dateFormat: v })} aria-label="Format tanggal">
          <option value="">Format bebas</option>
        </Select>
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
            <Select
              value={c.numFormat || "auto"}
              options={{ auto: "Format angka: otomatis", id: "Indonesia (1.234,56)", en: "Internasional (1,234.56)" }}
              onValueChange={(v) => edit({ numFormat: v as VerifyCondition["numFormat"] })}
              aria-label="Format angka"
            />
            <Input type="number" step="any" value={c.tolerance ?? ""} placeholder="Toleransi ±" aria-label="Toleransi" onChange={(e) => edit({ tolerance: e.target.value })} />
          </Row>
        </div>
      </details>
    </>
  );
}
