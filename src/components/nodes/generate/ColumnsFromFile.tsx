"use client";
// Tombol "Ambil kolom dari file": pilih / tarik contoh file (CSV, TSV, TXT, XLSX), lalu kolom Generate File
// dibuatkan sesuai file itu, lengkap dengan tebakan isinya (urutan, ID, angka, tanggal, pilihan, nama, …).
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import type { GenColumn } from "@/shared/types";
import { CSV_DELIMITERS } from "@/shared/constants";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { summarize } from "../shared/summaries";
import type { NodeFormProps } from "../types";

interface FileColumn {
  name: string;
  samples: string[];
  guess: GenColumn;
}
interface FileInfo {
  fileName: string;
  format: "csv" | "xlsx";
  delimiter: "," | ";" | "|" | "tab";
  sheets: string[];
  sheet: string;
  rowCount: number;
  columns: FileColumn[];
}

const ACCEPT = ".csv,.tsv,.txt,.xlsx,.xlsm";

export function ColumnsFromFile({ count, update }: { count: number; update: NodeFormProps<"generate">["update"] }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<FileInfo | null>(null);
  const [header, setHeader] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [guess, setGuess] = useState<"guess" | "names">("guess");
  const [replace, setReplace] = useState(true);
  const [settings, setSettings] = useState(true);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  async function read(f: File, opts: { header: boolean; sheet?: string }) {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", f);
      form.set("header", String(opts.header));
      if (opts.sheet) form.set("sheet", opts.sheet);
      const res = await fetch("/api/generate/from-file", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setFile(f);
      setInfo(body);
      setPicked(body.columns.map((_: unknown, i: number) => i));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setFile(null);
    setInfo(null);
    setError("");
  }

  function apply() {
    if (!info || !picked.length) return;
    const columns: GenColumn[] = picked.map((i) => {
      const c = info.columns[i];
      return guess === "guess" ? structuredClone(c.guess) : { name: c.name, kind: "pattern", value: "" };
    });
    update((d) => {
      d.mode = "columns";
      d.columns = replace ? columns : [...d.columns, ...columns];
      if (settings) {
        d.format = info.format;
        if (info.format === "csv") d.csvDelimiter = info.delimiter;
        if (info.format === "xlsx" && info.sheet) d.sheetName = info.sheet;
        d.header = header;
        d.fileName = info.fileName.replace(/\.[^.]+$/, "");
        d.rowsMode = "fixed";
        d.rows = Math.max(1, Math.min(info.rowCount || 1, 10000));
      }
    });
    close();
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} title="Buat kolom sesuai file contoh (CSV, TSV, TXT, XLSX)">
        <FileUp className="size-4" />
        Ambil kolom dari file…
      </Button>
    );
  }

  const delimLabel = info?.format === "csv" ? (CSV_DELIMITERS as Record<string, string>)[info.delimiter] ?? info.delimiter : "";

  return (
    <div className="basis-full rounded-lg border border-line bg-panel p-3">
      <div className="mb-2 text-sm font-semibold">Ambil kolom dari file</div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void read(f, { header });
        }}
        className={`mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-xs ${dragging ? "border-accent bg-accent/10" : "border-line"}`}
      >
        <Button onClick={() => picker.current?.click()} disabled={busy}>
          {busy ? "Membaca…" : file ? "Ganti file" : "Pilih file"}
        </Button>
        <span className="min-w-0 flex-1 truncate text-muted">{file ? file.name : "atau tarik file ke sini (CSV, TSV, TXT, XLSX)"}</span>
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void read(f, { header });
          }}
        />
      </div>
      {error && <Hint tone="danger">{error}</Hint>}

      {info && (
        <>
          <p className="mb-2 text-xs text-muted">
            {info.format === "xlsx" ? `XLSX, sheet “${info.sheet}”` : `CSV, pemisah ${delimLabel}`} · {info.rowCount} baris data · {info.columns.length} kolom
          </p>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Checkbox
              checked={header}
              onChange={(v) => {
                setHeader(v);
                if (file) void read(file, { header: v, sheet: info.sheet });
              }}
            >
              Baris pertama berisi nama kolom
            </Checkbox>
            {info.sheets.length > 1 && (
              <Select value={info.sheet} onValueChange={(s) => file && void read(file, { header, sheet: s })} aria-label="Sheet">
                {info.sheets.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            )}
          </div>

          <Field label="Isi kolom" group>
            <Segmented value={guess} options={[["guess", "Tebak dari contoh data"], ["names", "Nama kolom saja"]]} onChange={setGuess} />
          </Field>

          <div className="mb-1 flex items-start gap-3 text-xs text-muted">
            <span className="min-w-0 flex-1">Centang kolom yang dipakai ({picked.length} dari {info.columns.length})</span>
            <span className="flex shrink-0 gap-3">
              <button type="button" className="hover:text-accent" onClick={() => setPicked(info.columns.map((_, i) => i))}>Semua</button>
              <button type="button" className="hover:text-accent" onClick={() => setPicked([])}>Kosongkan</button>
            </span>
          </div>
          <ul className="mb-2 max-h-72 space-y-1 overflow-auto rounded-lg border border-line p-1.5">
            {info.columns.map((c, i) => (
              <li key={i}>
                <Checkbox checked={picked.includes(i)} onChange={(on) => setPicked((p) => info.columns.map((_, k) => k).filter((k) => (k === i ? on : p.includes(k))))}>
                  <span className="block min-w-0">
                    <span className="block truncate text-[13px] font-medium">{c.name}</span>
                    <span className="block truncate font-mono text-[11.5px] text-muted" title={summarize.column(c.guess)}>
                      {guess === "guess" ? summarize.column(c.guess).split(" · ").slice(1).join(" · ") || "teks kosong" : "teks kosong"}
                    </span>
                    {c.samples.length > 0 && <span className="block truncate text-[11px] text-muted">contoh: {c.samples.join(", ")}</span>}
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>

          <Checkbox checked={replace} onChange={setReplace}>
            {count ? `Ganti ${count} kolom yang sudah ada` : "Ganti kolom yang sudah ada"}
          </Checkbox>
          <Checkbox checked={settings} onChange={setSettings}>
            Samakan pengaturan file: {info.format === "xlsx" ? "XLSX" : `CSV (${delimLabel})`}, nama file “{info.fileName.replace(/\.[^.]+$/, "")}”, {Math.min(info.rowCount || 1, 10000)} baris
          </Checkbox>
          <Hint>Tebakan bisa salah; setelah kolom dibuat, jenis isi tiap kolom tetap bisa diubah.</Hint>
          <div className="flex gap-2">
            <Button variant="primary" onClick={apply} disabled={!picked.length}>Buat {picked.length} kolom</Button>
            <Button onClick={close}>Batal</Button>
          </div>
        </>
      )}
      {!info && (
        <div className="flex gap-2">
          <Button onClick={close}>Batal</Button>
        </div>
      )}
    </div>
  );
}
