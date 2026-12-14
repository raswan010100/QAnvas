"use client";
// Isian kolom jenis "Dari variabel": pilih variabel daftar/tabel dan kolom yang diambil.
import type { GenColumn } from "@/shared/types";
import { Hint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Row } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useTableVars } from "./vars";

export function VarColumnFields({ col, edit }: { col: GenColumn; edit: (patch: Partial<GenColumn>) => void }) {
  const tables = useTableVars();
  const name = col.varName ?? "";
  const known = tables.find((t) => t.name === name);
  // nama kolom dicocokkan tanpa membedakan huruf besar/kecil, sama seperti saat run
  const current = col.varColumn ?? "";
  const match = known?.columns.find((c) => c.toLowerCase() === current.toLowerCase());
  const listId = "generate-table-vars";

  return (
    <>
      <Row>
        <ItemField label="Variabel">
          <Input mono list={listId} value={name} placeholder="misal nasabah" onChange={(e) => edit({ varName: e.target.value.trim() })} />
        </ItemField>
        {known && known.columns.length === 1 ? (
          <ItemField label="Kolom data">
            <Input disabled readOnly value="(daftar, tanpa kolom)" />
          </ItemField>
        ) : (
          <ItemField label="Kolom data">
            {known ? (
              <Select value={match ?? current} onValueChange={(v) => edit({ varColumn: v })}>
                <option value="">— pilih kolom —</option>
                {current && !match && <option value={current}>{current} (tidak ada di run terakhir)</option>}
                {[...new Set(known.columns)].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            ) : (
              <Input value={col.varColumn ?? ""} placeholder="misal no_rekening" onChange={(e) => edit({ varColumn: e.target.value })} />
            )}
          </ItemField>
        )}
      </Row>
      <datalist id={listId}>
        {tables.map((t) => <option key={t.name} value={t.name}>{`${t.count} baris · ${t.columns.join(", ")}`}</option>)}
      </datalist>

      {known ? (
        <Hint>
          Run terakhir: {known.count} baris. Baris ke-1 file diisi baris ke-1 variabel, dan seterusnya.
          {known.columns.length === 1 && " Variabel ini berupa daftar, jadi tidak perlu memilih kolom."}
        </Hint>
      ) : (
        <Hint>
          Isi dengan variabel daftar/tabel, misalnya hasil kartu Database dengan pilihan “Seluruh tabel”.
          Jalankan workflow sekali supaya daftar kolomnya muncul di sini, atau ketik nama kolomnya.
        </Hint>
      )}
    </>
  );
}
