"use client";
// Tombol "Petakan dari variabel": pilih variabel tabel dari run terakhir, centang kolom yang
// dibutuhkan, lalu kolom "Dari variabel" dibuatkan sekaligus.
import { useState } from "react";
import type { GenColumn } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { NodeFormProps } from "../types";
import { useTableVars } from "./vars";

/** Nama kolom unik: kalau sudah dipakai, tambahkan _2, _3, … */
function uniqueName(name: string, taken: Set<string>) {
  let n = name;
  for (let i = 2; taken.has(n); i++) n = `${name}_${i}`;
  taken.add(n);
  return n;
}

export function MapFromVariable({ update }: { update: NodeFormProps<"generate">["update"] }) {
  const tables = useTableVars();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [replace, setReplace] = useState(false);
  const table = tables.find((t) => t.name === name);

  function choose(n: string) {
    setName(n);
    setPicked(tables.find((t) => t.name === n)?.columns ?? []);
  }
  function start() {
    setOpen(true);
    if (!table && tables.length) choose(tables[0].name);
  }
  function toggle(c: string, on: boolean) {
    // pertahankan urutan kolom seperti di variabel
    setPicked((p) => table!.columns.filter((x) => (x === c ? on : p.includes(x))));
  }
  function apply() {
    if (!table || !picked.length) return;
    update((d) => {
      if (replace) d.columns = [];
      const taken = new Set(d.columns.map((c) => c.name));
      const added: GenColumn[] = picked.map((c) => ({
        name: uniqueName(c, taken),
        kind: "var",
        varName: table.name,
        varColumn: table.columns.length > 1 ? c : "",
      }));
      d.columns.push(...added);
      // jumlah baris otomatis mengikuti variabel, kalau sebelumnya belum diatur
      if (d.rowsMode !== "var") {
        d.rowsMode = "var";
        d.rowsFrom = table.name;
      }
    });
    setOpen(false);
  }

  if (!open) {
    return <Button onClick={start}>Petakan dari variabel…</Button>;
  }

  return (
    <div className="basis-full rounded-lg border border-line bg-panel p-3">
      <div className="mb-2 text-sm font-semibold">Petakan kolom dari variabel</div>
      {!tables.length ? (
        <>
          <Hint>
            Belum ada variabel daftar/tabel dari run terakhir. Simpan hasil query ke variabel dengan pilihan “Seluruh tabel” di
            kartu Database, jalankan workflow sekali, lalu buka lagi menu ini.
          </Hint>
          <Button onClick={() => setOpen(false)}>Tutup</Button>
        </>
      ) : (
        <>
          <Field label="Variabel">
            <Select value={name} onValueChange={choose}>
              {tables.map((t) => <option key={t.name} value={t.name}>{`${t.name} (${t.count} baris)`}</option>)}
            </Select>
          </Field>
          {table && (
            <>
              <div className="mb-1 flex items-start gap-3 text-xs text-muted">
                <span className="min-w-0 flex-1">Centang kolom yang dimasukkan ke file ({picked.length} dari {table.columns.length})</span>
                <span className="flex shrink-0 gap-3">
                  <button type="button" className="hover:text-accent" onClick={() => setPicked(table.columns)}>Semua</button>
                  <button type="button" className="hover:text-accent" onClick={() => setPicked([])}>Kosongkan</button>
                </span>
              </div>
              <div className="mb-2 grid max-h-48 grid-cols-2 gap-x-3 overflow-auto">
                {[...new Set(table.columns)].map((c) => (
                  <Checkbox key={c} checked={picked.includes(c)} onChange={(v) => toggle(c, v)}>
                    <span className="font-mono text-xs">{c}</span>
                  </Checkbox>
                ))}
              </div>
              <Checkbox checked={replace} onChange={setReplace}>Hapus kolom yang sudah ada</Checkbox>
              <Hint>Setelah ditambahkan, nama dan urutan kolom bisa diubah, dan kolom lain (acak, pola) bisa ditambahkan.</Hint>
            </>
          )}
          <div className="flex gap-2">
            <Button variant="primary" onClick={apply} disabled={!picked.length}>Tambah {picked.length} kolom</Button>
            <Button onClick={() => setOpen(false)}>Batal</Button>
          </div>
        </>
      )}
    </div>
  );
}
