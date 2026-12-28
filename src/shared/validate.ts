// Validasi isi kartu. Satu-satunya sumber aturan: dipakai UI (tanda ⚠) dan server (sebelum run).
import {
  CHECKS, CHECK_NEEDS_VALUE, CHECK_NUMERIC, DB_TYPES, NEEDS_VALUE, NEEDS_VAR, NEEDS_XPATH,
  NO_RIGHT, OPS, READ_MODES, ACTIONS, HTTP_METHODS, API_SAVE_SOURCES, JOB_SAVE_SOURCES,
} from "./constants";
import { GENERATOR_NAMES, parsePattern } from "./pattern";
import { BUILTIN_NAMES } from "./wfvars";
import { LOOP_MAX } from "./loop";
import { isReadOnlySql } from "./sql";
import type { NodeDataMap, NodeType, WorkflowNode } from "./types";

export const VAR_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const hasVar = (v: unknown) => /\{\{/.test(String(v ?? ""));
const blank = (v: unknown) => String(v ?? "").trim() === "";
const badVar = (v: unknown) => !VAR_NAME.test(String(v ?? ""));
const varMsg = (v: unknown, where: string) =>
  GENERATOR_NAMES.has(String(v ?? "").trim())
    ? `nama variabel ${where} "${String(v).trim()}" dipakai untuk pembuat nilai {{${String(v).trim()}:…}}, pakai nama lain`
    : `nama variabel ${where} ${blank(v) ? "kosong" : "tidak valid"}`;
/** Nama untuk variabel baru: harus valid dan bukan nama pembuat nilai (acak, urut, …). */
const badNewVar = (v: unknown) => badVar(v) || GENERATOR_NAMES.has(String(v ?? "").trim());

type Rules = { [T in NodeType]: (d: NodeDataMap[T]) => string[] };

const rules: Rules = {
  start: () => [],

  upload(d) {
    const p: string[] = [];
    if (d.source === "local" && !d.fileId) p.push("file belum diunggah");
    if (d.source === "url" && blank(d.fileUrl)) p.push("URL file kosong");
    if (blank(d.host)) p.push(d.protocol === "http" ? "URL endpoint kosong" : "host kosong");
    if (blank(d.username)) p.push("username kosong");
    if (blank(d.password)) p.push("password kosong");
    return p;
  },

  download(d) {
    const p: string[] = [];
    if (d.protocol === "http") {
      if (!/^https?:\/\//.test(d.host || "") && !hasVar(d.host)) p.push("URL file harus diawali http:// atau https://");
    } else {
      if (blank(d.host)) p.push("host kosong");
      if (blank(d.remoteFile)) p.push("path file di server kosong");
      if (blank(d.username)) p.push("username kosong");
      if (blank(d.password)) p.push("password kosong");
    }
    if (d.dest === "folder" && blank(d.localPath)) p.push("folder tujuan kosong");
    return p;
  },

  generate(d) {
    const p: string[] = [];
    if (!["csv", "xlsx", "pdf"].includes(d.format)) p.push("format harus csv, xlsx, atau pdf");
    if (d.mode === "manual") {
      if (blank(d.manual)) p.push("data manual kosong");
    } else {
      const cols = d.columns || [];
      const rows = Number(d.rows);
      if (!cols.length) p.push("belum ada kolom");
      if (d.rowsMode === "var") {
        if (badVar(d.rowsFrom)) p.push("pilih variabel untuk jumlah baris");
      } else if (!(rows >= 1 && rows <= 100000)) p.push("jumlah baris harus 1–100000");
      const pct = Number(d.badPct || 0);
      if (!(pct >= 0 && pct <= 100)) p.push("data negatif harus 0–100%");
      cols.forEach((c, i) => {
        const n = `kolom ${i + 1}`;
        if (blank(c.name)) p.push(`nama ${n} kosong`);
        if (c.kind === "list" && !String(c.value || "").split(",").some((s) => s.trim())) p.push(`daftar pilihan ${n} kosong`);
        if (c.kind === "pattern" || c.kind === "fixed") {
          parsePattern(String(c.value ?? ""), cols.slice(0, i).map((x) => x.name)).errors.forEach((e) => p.push(`${n}: ${e}`));
        }
        if (c.kind === "var" && badVar(c.varName)) p.push(`${n}: nama variabel belum diisi atau tidak valid`);
        if (c.kind === "number" && Number(c.min) > Number(c.max)) p.push(`${n}: min lebih besar dari max`);
        if (c.kind === "date" && ((c.from && isNaN(+new Date(c.from))) || (c.to && isNaN(+new Date(c.to))))) p.push(`${n}: tanggal tidak valid`);
      });
    }
    if (d.dest === "folder" && blank(d.localPath)) p.push("folder tujuan kosong");
    return p;
  },

  database(d) {
    const p: string[] = [];
    if (!(d.dbType in DB_TYPES)) p.push("jenis database tidak dikenal");
    if (d.dbType === "sqlite") {
      if (blank(d.file)) p.push("path file SQLite kosong");
    } else {
      if (blank(d.host)) p.push("host kosong");
      if (blank(d.username)) p.push("username kosong");
    }
    const queries = d.queries || [];
    if (!queries.some((q) => !blank(q.sql))) p.push("belum ada query");
    queries.forEach((q, i) => {
      if (blank(q.sql)) return;
      const n = `query ${i + 1}`;
      if (d.readOnly && !hasVar(q.sql) && !isReadOnlySql(q.sql)) p.push(`${n} bukan SELECT (mode hanya baca)`);
      if (q.check && !(q.check in CHECKS)) p.push(`cek ${n} tidak dikenal`);
      if (CHECK_NEEDS_VALUE.includes(q.check) && blank(q.expect)) p.push(`nilai cek ${n} kosong`);
      if (CHECK_NUMERIC.includes(q.check) && !blank(q.expect) && !hasVar(q.expect) && isNaN(Number(q.expect))) p.push(`nilai cek ${n} harus angka`);
      if (!blank(q.saveVar) && badNewVar(q.saveVar)) p.push(varMsg(q.saveVar, n));
    });
    if ((d.saveAs === "csv" || d.saveAs === "xlsx") && d.dest === "folder" && blank(d.localPath)) p.push("folder tujuan kosong");
    return p;
  },

  scenario(d) {
    const p: string[] = [];
    if (blank(d.url)) p.push("URL kosong");
    (d.steps || []).forEach((s, i) => {
      const n = `langkah ${i + 1}`;
      if (!(s.action in ACTIONS)) p.push(`aksi ${n} tidak dikenal`);
      if (NEEDS_XPATH.includes(s.action) && blank(s.xpath)) p.push(`XPath ${n} kosong`);
      if (NEEDS_VALUE[s.action] && blank(s.value)) p.push(`${NEEDS_VALUE[s.action]} ${n} kosong`);
      if (NEEDS_VAR.includes(s.action) && badNewVar(s.var)) p.push(varMsg(s.var, n));
      if (s.action === "download" && !blank(s.var) && badNewVar(s.var)) p.push(varMsg(s.var, n));
      if (s.action === "get" && s.prop === "attr" && blank(s.attr)) p.push(`nama atribut ${n} kosong`);
    });
    return p;
  },

  readfile(d) {
    const p: string[] = [];
    if (d.source === "path" && blank(d.path)) p.push("path file kosong");
    const xs = d.extracts || [];
    if (!xs.length) p.push("belum ada nilai yang diambil");
    xs.forEach((x, i) => {
      const n = `ambil nilai ${i + 1}`;
      if (badNewVar(x.var)) p.push(varMsg(x.var, n));
      if (!(x.mode in READ_MODES)) p.push(`mode ${n} tidak dikenal`);
      if (x.mode === "lookup" && (blank(x.findColumn) || blank(x.findValue))) p.push(`${n}: kolom dan nilai yang dicari wajib diisi`);
      if (x.mode === "after" && blank(x.label)) p.push(`${n}: label kosong`);
      if (x.mode === "regex" && blank(x.pattern)) p.push(`${n}: pola kosong`);
      if (x.mode === "contains" && blank(x.text)) p.push(`${n}: teks kosong`);
      if (x.mode === "json" && blank(x.jsonPath)) p.push(`${n}: path JSON kosong`);
    });
    return p;
  },

  verify(d) {
    const p: string[] = [];
    const conds = d.conditions || [];
    if (!conds.some((c) => !blank(c.left))) p.push("belum ada kondisi");
    conds.forEach((c, i) => {
      if (blank(c.left)) return;
      if (!(c.op in OPS)) p.push(`operator kondisi ${i + 1} tidak dikenal`);
      else if (!NO_RIGHT.includes(c.op) && String(c.right ?? "") === "") p.push(`nilai kanan kondisi ${i + 1} kosong`);
    });
    return p;
  },

  api(d) {
    const p: string[] = [];
    if (!HTTP_METHODS.includes(d.method)) p.push("method tidak dikenal");
    if (blank(d.url)) p.push("URL kosong");
    else if (!/^https?:\/\//i.test(d.url) && !hasVar(d.url)) p.push("URL harus diawali http:// atau https://");
    if (d.bodyType === "json" && !blank(d.body) && !hasVar(d.body)) {
      try {
        JSON.parse(d.body);
      } catch {
        p.push("body JSON tidak valid");
      }
    }
    if (d.authType === "basic" && blank(d.username)) p.push("username Basic auth kosong");
    if (d.authType === "bearer" && blank(d.token)) p.push("token Bearer kosong");
    const t = Number(d.timeoutSec);
    if (!blank(d.timeoutSec) && !(t > 0 && t <= 600)) p.push("timeout harus 1–600 detik");
    (d.saves || []).forEach((s, i) => {
      const n = `simpan ${i + 1}`;
      if (badNewVar(s.var)) p.push(varMsg(s.var, n));
      if (!(s.source in API_SAVE_SOURCES)) p.push(`sumber ${n} tidak dikenal`);
      if ((s.source === "json" || s.source === "header") && blank(s.path)) p.push(`${n}: ${s.source === "json" ? "path JSON" : "nama header"} kosong`);
    });
    return p;
  },

  setvar(d) {
    const p: string[] = [];
    if (!d.items?.length) p.push("belum ada variabel");
    d.items?.forEach((x, i) => {
      const n = `variabel ${i + 1}`;
      if (badVar(x.var)) p.push(`${n}: nama belum diisi atau tidak valid`);
      else if (GENERATOR_NAMES.has(x.var.trim())) p.push(`${n}: "${x.var}" dipakai untuk pembuat nilai {{${x.var}:…}}, pakai nama lain`);
      else if (BUILTIN_NAMES.has(x.var.trim())) p.push(`${n}: "${x.var}" sudah dipakai variabel bawaan`);
      parsePattern(String(x.value ?? ""), []).errors.forEach((e) => p.push(`${n}: ${e}`));
    });
    return p;
  },
  loop(d) {
    const p: string[] = [];
    const isVarRef = (v: unknown) => /^\s*\{\{[^{}]+\}\}\s*$/.test(String(v ?? ""));
    const intIn = (v: unknown, min: number, max: number) => {
      const x = Number(v);
      return Number.isInteger(x) && x >= min && x <= max;
    };
    if (d.mode === "rows") {
      const src = String(d.source ?? "").trim().replace(/^\{\{\s*|\s*\}\}$/g, "");
      if (!src) p.push("pilih variabel tabel / daftar yang diulang");
      else if (badVar(src)) p.push(`nama variabel "${src}" tidak valid`);
      if (badVar(d.rowVar)) p.push("nama variabel baris belum diisi atau tidak valid");
      else if (GENERATOR_NAMES.has(String(d.rowVar).trim()) || BUILTIN_NAMES.has(String(d.rowVar).trim())) p.push(`"${d.rowVar}" sudah dipakai, pakai nama lain untuk variabel baris`);
    } else if (d.mode === "count") {
      if (blank(d.count)) p.push("jumlah putaran kosong");
      else if (!isVarRef(d.count) && !intIn(d.count, 1, LOOP_MAX)) p.push(`jumlah putaran harus 1–${LOOP_MAX}`);
    } else if (d.mode === "until") {
      if (!intIn(d.maxTries, 1, LOOP_MAX)) p.push(`maksimal percobaan harus 1–${LOOP_MAX}`);
    } else p.push("cara mengulang tidak dikenal");
    if (!blank(d.delaySec) && !(Number(d.delaySec) >= 0 && Number(d.delaySec) <= 3600)) p.push("jeda harus 0–3600 detik");
    return p;
  },
  report(d) {
    const p: string[] = [];
    if (!d.html && !d.pdf) p.push("pilih minimal satu format (HTML atau PDF)");
    if (blank(d.fileName)) p.push("nama file kosong");
    else if (/[\\/:*?"<>|]/.test(d.fileName)) p.push('nama file tidak boleh berisi \\ / : * ? " < > |');
    return p;
  },
  job(d) {
    const p: string[] = [];
    if (blank(d.host)) p.push("host kosong");
    if (blank(d.username)) p.push("username kosong");
    if (d.authType === "key" ? blank(d.keyPath) : blank(d.password)) p.push(d.authType === "key" ? "path private key kosong" : "password kosong");
    if (blank(d.command)) p.push("perintah kosong");
    const t = Number(d.timeoutSec);
    if (!blank(d.timeoutSec) && !(t > 0 && t <= 86400)) p.push("timeout harus 1–86400 detik");
    if (!blank(d.expectExit) && !/^\d+$/.test(String(d.expectExit))) p.push("exit code yang diharapkan harus angka");
    (d.saves || []).forEach((s, i) => {
      const n = `simpan ${i + 1}`;
      if (badNewVar(s.var)) p.push(varMsg(s.var, n));
      if (!(s.source in JOB_SAVE_SOURCES)) p.push(`sumber ${n} tidak dikenal`);
      if (s.source === "regex") {
        if (blank(s.pattern)) p.push(`${n}: pola regex kosong`);
        else {
          try {
            new RegExp(String(s.pattern));
          } catch {
            p.push(`${n}: pola regex tidak valid`);
          }
        }
      }
    });
    return p;
  },
};

/** Daftar masalah pada kartu (kosong = siap dijalankan). */
export function problems(node: Pick<WorkflowNode, "type" | "data">): string[] {
  const rule = rules[node.type] as ((d: unknown) => string[]) | undefined;
  return rule ? rule(node.data || {}) : [`jenis kartu "${node.type}" tidak dikenal`];
}
