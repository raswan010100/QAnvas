"use client";
// Isian kolom jenis "Dari variabel": pilih variabel daftar/tabel dan kolom yang diambil.
import type { GenColumn } from "@/shared/types";
import { Hint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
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
      <Input
        mono
        list={listId}
        value={name}
        placeholder="nama variabel, misal nasabah"
        aria-label="Variabel"
        onChange={(e) => edit({ varName: e.target.value.trim() })}
      />
      <datalist id={listId}>
        {tables.map((t) => <option key={t.name} value={t.name}>{`${t.count} baris · ${t.columns.join(", ")}`}</option>)}
      </datalist>

      {known && known.columns.length > 1 ? (
        <Select
          value={match ?? current}
          onValueChange={(v) => edit({ varColumn: v })}
          aria-label="Kolom data"
        >
          <option value="">— pilih kolom —</option>
          {current && !match && <option value={current}>{current} (tidak ada di run terakhir)</option>}
          {known.columns.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      ) : known ? null : (
        <Input value={col.varColumn ?? ""} placeholder="kolom yang diambil, misal no_rekening" aria-label="Kolom data" onChange={(e) => edit({ varColumn: e.target.value })} />
      )}
      <ItemLabel>Variabel · Kolom data</ItemLabel>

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
