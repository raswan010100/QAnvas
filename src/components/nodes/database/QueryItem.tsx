import { CHECKS, CHECK_NEEDS_VALUE, CHECK_NUMERIC, SAVE_MODES } from "@/shared/constants";
import { isReadOnlySql } from "@/shared/sql";
import type { DbQuery } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function QueryItem({ q, readOnly, edit }: { q: DbQuery; index: number; readOnly: boolean; edit: (patch: Partial<DbQuery>) => void }) {
  const blocked = readOnly && q.sql.trim() !== "" && !q.sql.includes("{{") && !isReadOnlySql(q.sql);
  const mode = q.saveMode || "value";
  const needsColumn = ["valueEq", "valueContains"].includes(q.check);
  const needsExpect = CHECK_NEEDS_VALUE.includes(q.check);
  return (
    <>
      <ItemField label="SQL">
        <Textarea
          mono
          spellCheck={false}
          className={cn("min-h-20", blocked && "border-danger")}
          value={q.sql}
          placeholder="misal SELECT * FROM users WHERE email = 'qa@contoh.id'"
          onChange={(e) => edit({ sql: e.target.value })}
        />
      </ItemField>
      <ItemField label="Cek hasil">
        <Select value={q.check || "none"} options={CHECKS} onValueChange={(v) => edit({ check: v })} />
      </ItemField>
      {(needsColumn || needsExpect) && (
        <Row cols={needsColumn && needsExpect ? "1fr 1fr" : "1fr"}>
          {needsColumn && (
            <ItemField label="Kolom yang dicek">
              <Input value={q.column} placeholder="kosong = kolom pertama" onChange={(e) => edit({ column: e.target.value })} />
            </ItemField>
          )}
          {needsExpect && (
            <ItemField label="Nilai yang diharapkan">
              <Input value={q.expect} placeholder={CHECK_NUMERIC.includes(q.check) ? "angka, misal 81" : "misal AKTIF"} onChange={(e) => edit({ expect: e.target.value })} />
            </ItemField>
          )}
        </Row>
      )}
      <ItemField label="Simpan ke variabel (opsional)">
        <Input value={q.saveVar || ""} placeholder="misal nasabah" onChange={(e) => edit({ saveVar: e.target.value })} />
      </ItemField>
      <ItemField label="Yang disimpan">
        <Select value={mode} options={SAVE_MODES} onValueChange={(v) => edit({ saveMode: v as DbQuery["saveMode"] })} />
      </ItemField>
      {q.saveVar && (mode === "value" || mode === "column") && (
        <ItemField label="Kolom yang disimpan">
          <Input value={q.saveColumn || ""} placeholder="kosong = kolom pertama" onChange={(e) => edit({ saveColumn: e.target.value })} />
        </ItemField>
      )}
    </>
  );
}
