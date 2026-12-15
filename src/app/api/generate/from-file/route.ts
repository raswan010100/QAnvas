// Tombol "Ambil kolom dari file" di kartu Generate File: baca contoh file (CSV / TSV / TXT / XLSX),
// lalu kembalikan nama kolom, contoh nilai, dan tebakan pengaturan tiap kolom. File tidak disimpan.
import ExcelJS from "exceljs";
import { parseDelimited } from "@/server/engine/datagen";
import { fail, handle, json } from "@/server/http";
import { inferColumn } from "@/shared/infer-columns";

export const dynamic = "force-dynamic";

const MAX_MB = 20;
/** baris data yang dipakai untuk menebak isi kolom */
const SAMPLE_ROWS = 500;

/** Nilai sel XLSX sebagai teks; tanggal jadi YYYY-MM-DD. */
function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as { richText?: { text: string }[]; result?: unknown; text?: unknown; error?: unknown };
    if (o.richText) return o.richText.map((t) => t.text).join("");
    if ("result" in o) return cell(o.result);
    if (o.text !== undefined) return cell(o.text);
    if (o.error) return String(o.error);
    return JSON.stringify(v);
  }
  return String(v);
}

/** Pemisah CSV yang paling sering muncul di baris pertama (sama dengan cara parseDelimited membaca). */
function delimiterOf(text: string): "," | ";" | "|" | "tab" {
  const first = text.replace(/^﻿/, "").split(/\r?\n/)[0] ?? "";
  const count = (c: string) => first.split(c).length - 1;
  const best = ["\t", "|", ";", ","].reduce((b, c) => (count(c) > count(b) ? c : b), ",");
  return best === "\t" ? "tab" : (best as "," | ";" | "|");
}

export const POST = handle(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail('Field "file" wajib diisi');
  if (file.size > MAX_MB * 1024 * 1024) return fail(`File lebih dari ${MAX_MB} MB; cukup pakai contoh beberapa baris saja`, 413);
  const header = form.get("header") !== "false";
  const wantSheet = String(form.get("sheet") || "");
  const ext = (file.name.match(/\.[^.]+$/)?.[0] ?? "").toLowerCase();

  let rows: string[][];
  let format: "csv" | "xlsx" = "csv";
  let delimiter: "," | ";" | "|" | "tab" = ",";
  let sheets: string[] = [];
  let sheet = "";
  if (ext === ".xlsx" || ext === ".xlsm") {
    format = "xlsx";
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as never);
    sheets = wb.worksheets.map((w) => w.name);
    const ws = (wantSheet && wb.getWorksheet(wantSheet)) || wb.worksheets[0];
    if (!ws) return fail("File XLSX tidak berisi sheet");
    sheet = ws.name;
    rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => rows.push((row.values as unknown[]).slice(1).map(cell)));
  } else if ([".csv", ".tsv", ".txt"].includes(ext)) {
    const text = await file.text();
    delimiter = delimiterOf(text);
    rows = parseDelimited(text);
  } else {
    return fail("Format belum didukung. Pakai file CSV, TSV, TXT (berpemisah), atau XLSX.");
  }

  rows = rows.filter((r) => r.some((c) => String(c).trim() !== ""));
  if (!rows.length) return fail("File kosong");
  const width = Math.max(...rows.map((r) => r.length));
  const names = header
    ? Array.from({ length: width }, (_, i) => String(rows[0][i] ?? "").trim() || `Kolom ${i + 1}`)
    : Array.from({ length: width }, (_, i) => `Kolom ${i + 1}`);
  const data = header ? rows.slice(1) : rows;
  const sample = data.slice(0, SAMPLE_ROWS);

  return json({
    fileName: file.name,
    format,
    delimiter,
    sheets,
    sheet,
    rowCount: data.length,
    columns: names.map((name, i) => {
      const values = sample.map((r) => r[i] ?? "");
      return { name, samples: values.filter((v) => String(v).trim() !== "").slice(0, 3), guess: inferColumn(name, values) };
    }),
  });
});
