import { CHECKS, CHECK_NEEDS_VALUE, CHECK_NUMERIC, SAVE_MODES } from "@/shared/constants";
import { isReadOnlySql } from "@/shared/sql";
import type { DbQuery } from "@/shared/types";
import { Row } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function QueryItem({ q, index, readOnly, edit }: { q: DbQuery; index: number; readOnly: boolean; edit: (patch: Partial<DbQuery>) => void }) {
  const blocked = readOnly && q.sql.trim() !== "" && !q.sql.includes("{{") && !isReadOnlySql(q.sql);
  const mode = q.saveMode || "value";
  return (
    <>
      <Textarea
        mono
        spellCheck={false}
        className={cn("min-h-20", blocked && "border-danger")}
        value={q.sql}
        placeholder="SELECT * FROM users WHERE email = 'qa@contoh.id'"
        aria-label={`SQL query ${index + 1}`}
        onChange={(e) => edit({ sql: e.target.value })}
      />
      <Select value={q.check || "none"} options={CHECKS} onValueChange={(v) => edit({ check: v })} aria-label="Cek hasil" />
      {["valueEq", "valueContains"].includes(q.check) && (
        <Input value={q.column} placeholder="Nama kolom (kosong = kolom pertama)" aria-label="Kolom" onChange={(e) => edit({ column: e.target.value })} />
      )}
      {CHECK_NEEDS_VALUE.includes(q.check) && (
        <Input value={q.expect} placeholder={CHECK_NUMERIC.includes(q.check) ? "Angka" : "Nilai yang diharapkan"} aria-label="Nilai yang diharapkan" onChange={(e) => edit({ expect: e.target.value })} />
      )}
      <ItemLabel>Simpan hasil ke variabel (opsional)</ItemLabel>
      <Row>
        <Input value={q.saveVar || ""} placeholder="nama_variabel" aria-label="Simpan ke variabel" onChange={(e) => edit({ saveVar: e.target.value })} />
        <Select value={mode} options={SAVE_MODES} onValueChange={(v) => edit({ saveMode: v as DbQuery["saveMode"] })} aria-label="Yang disimpan" />
      </Row>
      {q.saveVar && (mode === "value" || mode === "column") && (
        <Input value={q.saveColumn || ""} placeholder="Kolom (kosong = kolom pertama)" aria-label="Kolom yang disimpan" onChange={(e) => edit({ saveColumn: e.target.value })} />
      )}
    </>
  );
}
