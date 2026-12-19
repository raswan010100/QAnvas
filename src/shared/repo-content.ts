// Isi file skenario di repo Git (sumber kebenaran bersama) dan ringkasan perubahannya.
// File repo tidak pernah berisi rahasia (password, token, nilai variabel rahasia), penanda tampilan
// (item terlipat), pilihan profil pribadi, atau keterkaitan repo; urutan kunci dibuat tetap supaya
// perbedaan di Merge Request hanya menunjukkan perubahan yang sebenarnya.
import { ACTIONS, SECRET_FIELDS } from "./constants";

export const REPO_FORMAT = 1;
/** Akhiran nama file skenario di repo. */
export const REPO_EXT = ".qanvas.json";

export const TYPE_LABELS: Record<string, string> = {
  start: "Start", upload: "Upload File", download: "Download File", generate: "Generate File", database: "Database",
  readfile: "Baca File", verify: "Verify", scenario: "Skenario", api: "Hit API", job: "Hit Job", setvar: "Set Variabel", report: "Generate Report",
};

type Obj = Record<string, unknown>;
export interface RepoNode { id: string; type: string; position: { x: number; y: number }; data: Obj }
interface RepoVar { name: string; value: string; values: Record<string, string>; secret: boolean }
export interface RepoDocument {
  app: "QAnvas";
  format: number;
  syntax: number;
  name: string;
  profiles: string[];
  vars: RepoVar[];
  nodes: RepoNode[];
  edges: { from: string; to: string }[];
}

/** Penanda tampilan / salin-tempel yang tidak ikut ke repo. */
const UI_KEYS = new Set(["_collapsed", "_copyFrom"]);

/** Salinan dengan kunci objek terurut (array tetap urut aslinya) dan tanpa penanda tampilan. */
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object") {
    const o = v as Obj;
    return Object.fromEntries(Object.keys(o).filter((k) => !UI_KEYS.has(k)).sort().map((k) => [k, canonical(o[k])]));
  }
  return v;
}

/** Isi file repo dari sebuah workflow. */
export function repoDocument(wf: { name: string; syntax?: number; profiles?: string[]; vars?: Partial<RepoVar>[]; nodes: { id: string; type: string; position?: { x: number; y: number }; data?: Obj }[]; edges: { from: string; to: string }[] }): RepoDocument {
  return {
    app: "QAnvas",
    format: REPO_FORMAT,
    syntax: wf.syntax ?? 2,
    name: wf.name,
    profiles: [...(wf.profiles ?? [])],
    vars: (wf.vars ?? []).map((v) => ({
      name: String(v.name ?? ""),
      // nilai rahasia tidak disimpan di repo; setiap orang mengisinya sendiri
      value: v.secret ? "" : String(v.value ?? ""),
      values: v.secret ? {} : (canonical(v.values ?? {}) as Record<string, string>),
      secret: !!v.secret,
    })),
    nodes: wf.nodes.map((n) => {
      const data = canonical(n.data ?? {}) as Obj;
      for (const k of SECRET_FIELDS) if (k in data) data[k] = "";
      return { id: n.id, type: n.type, position: { x: Math.round(n.position?.x ?? 0), y: Math.round(n.position?.y ?? 0) }, data };
    }),
    edges: wf.edges.map((e) => ({ from: e.from, to: e.to })),
  };
}

/** Teks file repo (JSON rapi + baris baru di akhir). */
export const repoText = (wf: Parameters<typeof repoDocument>[0]) => `${JSON.stringify(repoDocument(wf), null, 2)}\n`;

/** Nama file repo dari nama workflow: "Transfer SKN" → "transfer-skn.qanvas.json". */
export function repoFileName(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "workflow"}${REPO_EXT}`;
}

// ---------- perbedaan dua versi (untuk tampilan perbedaan, Merge Request, dan panel Repository) ----------


const FIELD_LABELS: Record<string, string> = {
  name: "nama", value: "isi", sql: "query", url: "URL", xpath: "XPath", var: "simpan ke variabel", column: "kolom", kind: "jenis isi",
  fileName: "nama file", localPath: "folder", format: "format", rows: "jumlah baris", host: "host", port: "port", username: "username",
  database: "database", remotePath: "path server", remoteFile: "file server", command: "perintah", method: "method", body: "body", bodyType: "jenis body",
  headers: "header", left: "kiri", right: "kanan", op: "operator", action: "aksi", fake: "jenis data", min: "min", max: "max", fmt: "format nilai",
  steps: "langkah", columns: "kolom", queries: "query", extracts: "nilai", conditions: "kondisi", items: "variabel", saves: "simpan",
  prop: "ambil", attr: "atribut", shot: "screenshot", shotLabel: "keterangan screenshot", shots: "screenshot", show: "tampilkan browser",
  speed: "kecepatan", title: "judul", text: "teks", label: "label", key: "kunci", path: "path", pattern: "pola", dest: "tujuan",
  dbType: "jenis database", ssl: "SSL", readOnly: "hanya baca", saveVar: "simpan ke variabel", saveMode: "bentuk hasil", saveAs: "simpan sebagai",
  saveColumn: "kolom yang disimpan", expect: "harapan", expectExit: "kode keluar", check: "cek", mode: "mode", seed: "seed", badPct: "data salah (%)",
  csvDelimiter: "pemisah CSV", header: "baris judul", sheet: "sheet", sheetName: "nama sheet", dateFormat: "format tanggal", numFormat: "format angka",
  dec: "desimal", rowsMode: "jumlah baris dari", rowsFrom: "baris dari variabel", manual: "isi manual", protocol: "protokol", timeoutSec: "batas waktu (detik)",
  authType: "autentikasi", jsonPath: "JSON path", failOnHttpError: "gagal jika HTTP error", ignoreCase: "abaikan huruf besar/kecil", trim: "abaikan spasi",
  tolerance: "toleransi", onFail: "jika gagal", fmtLeft: "format kiri", fmtRight: "format kanan", source: "sumber", file: "file", fileId: "file",
  fileUrl: "URL file", findColumn: "cari di kolom", findValue: "nilai dicari", row: "baris", start: "mulai", step: "kenaikan", to: "sampai", from: "dari",
  cwd: "folder kerja", combine: "gabungkan", html: "HTML", pdf: "PDF", pdfTitle: "judul PDF", logs: "log", vars: "variabel", whenShort: "jika kurang",
  form: "form", keyPath: "path kunci", varColumn: "kolom variabel", varName: "nama variabel", numberOnly: "hanya angka", bom: "BOM", fn: "fungsi",
};

/** Satu nilai yang berbeda. before/after undefined = tidak ada di versi itu. */
export interface FieldChange {
  /** jalur teknis, misal steps.2.xpath */
  path: string;
  /** label untuk orang, misal "langkah 3 (Klik) · XPath" */
  label: string;
  before?: string;
  after?: string;
}
export type DiffStatus = "added" | "removed" | "changed" | "moved" | "same";
export interface NodeDiff {
  id: string;
  type: string;
  name: string;
  status: DiffStatus;
  moved: boolean;
  before?: RepoNode;
  after?: RepoNode;
  fields: FieldChange[];
}
export interface EdgeDiff { from: string; to: string; status: "added" | "removed" | "same" }
export interface DocDiff {
  name?: { before: string; after: string };
  profiles?: { before: string[]; after: string[] };
  nodes: NodeDiff[];
  edges: EdgeDiff[];
  vars: FieldChange[];
  counts: { added: number; removed: number; changed: number; moved: number; edgesAdded: number; edgesRemoved: number; vars: number };
  /** true kalau isinya sama persis (posisi kartu tidak dihitung) */
  same: boolean;
}

const fieldLabel = (k: string) => FIELD_LABELS[k] ?? k;
const show = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

/** Nama item dalam daftar: kolom 1 (Nomor Aplikasi), langkah 3 (Klik), … */
function itemLabel(list: string, i: number, item: unknown) {
  const o = (item ?? {}) as Obj;
  const name = o.name ?? o.var ?? o.column ?? o.label ?? o.key ?? (list === "steps" && o.action ? ACTIONS[o.action as keyof typeof ACTIONS] ?? o.action : undefined);
  const base = `${fieldLabel(list)} ${i + 1}`;
  return name ? `${base} (${String(name)})` : base;
}

const isObjList = (v: unknown): v is Obj[] => Array.isArray(v) && v.length > 0 && v.every((i) => i && typeof i === "object" && !Array.isArray(i));

/** Ratakan isi kartu jadi jalur → { label, nilai }. Daftar item dipecah per item. */
function flatten(data: Obj, path = "", label = "", out = new Map<string, { label: string; value: string }>()) {
  for (const k of Object.keys(data).sort()) {
    if (UI_KEYS.has(k) || SECRET_FIELDS.includes(k)) continue;
    const v = data[k];
    const p = path ? `${path}.${k}` : k;
    if (isObjList(v)) {
      v.forEach((item, i) => flatten(item, `${p}.${i}`, `${label}${itemLabel(k, i, item)} · `, out));
    } else if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length && Object.values(v).every((x) => x === null || typeof x !== "object")) {
      for (const kk of Object.keys(v).sort()) out.set(`${p}.${kk}`, { label: `${label}${fieldLabel(k)} · ${kk}`, value: show((v as Obj)[kk]) });
    } else {
      const value = k === "action" && typeof v === "string" ? (ACTIONS[v as keyof typeof ACTIONS] ?? v) : show(v);
      out.set(p, { label: `${label}${fieldLabel(k)}`, value });
    }
  }
  return out;
}

/** Kemiripan dua item (0–1): bagian nilai yang sama; jenis aksi / isi yang berbeda membuatnya jauh. */
function similarity(a: unknown, b: unknown) {
  const x = (a ?? {}) as Obj, y = (b ?? {}) as Obj;
  for (const k of ["action", "kind", "op", "method"]) if (k in x && k in y && x[k] !== y[k]) return 0.2;
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => !UI_KEYS.has(k));
  if (!keys.length) return 1;
  return keys.filter((k) => JSON.stringify(canonical(x[k])) === JSON.stringify(canonical(y[k]))).length / keys.length;
}

/**
 * Pasangkan item dua daftar: item yang sama persis dicocokkan dulu (LCS), sisanya dipasangkan berurutan
 * di celah yang sama (= item diubah). Jadi langkah yang disisipkan di tengah terbaca "ditambah",
 * bukan membuat semua langkah sesudahnya terlihat berubah.
 */
export function alignItems(x: unknown[], y: unknown[]): [number | null, number | null][] {
  const kx = x.map((i) => JSON.stringify(canonical(i))), ky = y.map((i) => JSON.stringify(canonical(i)));
  const n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = kx[i] === ky[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: [number | null, number | null][] = [];
  let i = 0, j = 0, gx: number[] = [], gy: number[] = [];
  // celah: pasangkan item yang paling mirip (urutan tetap), sisanya ditambah / dihapus
  const flush = () => {
    const a = gx, b = gy;
    const sim = (i: number, j: number) => similarity(x[i], y[j]);
    const S = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    for (let p = a.length - 1; p >= 0; p--)
      for (let q = b.length - 1; q >= 0; q--) {
        const v = sim(a[p], b[q]);
        S[p][q] = Math.max(S[p + 1][q], S[p][q + 1], v >= 0.34 ? S[p + 1][q + 1] + v : -1);
      }
    let p = 0, q = 0;
    while (p < a.length || q < b.length) {
      if (p < a.length && q < b.length && sim(a[p], b[q]) >= 0.34 && S[p][q] === S[p + 1][q + 1] + sim(a[p], b[q])) out.push([a[p++], b[q++]]);
      else if (q >= b.length || (p < a.length && S[p][q] === S[p + 1][q])) out.push([a[p++], null]);
      else out.push([null, b[q++]]);
    }
    gx = [];
    gy = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && kx[i] === ky[j]) {
      flush();
      out.push([i++, j++]);
    } else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) gx.push(i++);
    else gy.push(j++);
  }
  flush();
  return out;
}

/** Semua nilai yang berbeda antara dua isi kartu. */
export function fieldChanges(a: Obj | undefined, b: Obj | undefined, path = "", label = ""): FieldChange[] {
  const out: FieldChange[] = [];
  const empty = (v?: string) => v === undefined || v === "" || v === '""' || v === "[]" || v === "{}";
  const keys = [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].sort();
  for (const k of keys) {
    if (UI_KEYS.has(k) || SECRET_FIELDS.includes(k)) continue;
    const x = a?.[k], y = b?.[k];
    const p = path ? `${path}.${k}` : k;
    const listX = isObjList(x) || (Array.isArray(x) && !x.length), listY = isObjList(y) || (Array.isArray(y) && !y.length);
    if ((isObjList(x) || isObjList(y)) && (listX || x === undefined) && (listY || y === undefined)) {
      const xs = (x ?? []) as Obj[], ys = (y ?? []) as Obj[];
      const pairs = alignItems(xs, ys);
      // item yang hanya pindah urutan (isi sama persis): satu baris "urutan", bukan dihapus + ditambah
      const key = (o: Obj) => JSON.stringify(canonical(o));
      const removed = pairs.filter(([, j]) => j === null).map(([i]) => i!);
      for (const pr of pairs) {
        const [i, j] = pr;
        if (i !== null || j === null) continue;
        const r = removed.findIndex((ri) => key(xs[ri]) === key(ys[j]));
        if (r < 0) continue;
        const from = removed.splice(r, 1)[0];
        pr[0] = from;
        pairs.splice(pairs.findIndex(([a, b]) => a === from && b === null), 1);
        out.push({ path: `${p}.${j}.~urutan`, label: `${label}${itemLabel(k, j, ys[j])} · urutan`, before: String(from + 1), after: String(j + 1) });
      }
      for (const [i, j] of pairs) {
        if (i !== null && j !== null && key(xs[i]) === key(ys[j])) continue;
        const itemPath = j !== null ? `${p}.${j}` : `${p}.lama${i}`;
        const itemName = j !== null ? itemLabel(k, j, ys[j]) : itemLabel(k, i!, xs[i!]);
        out.push(...fieldChanges(i !== null ? xs[i] : undefined, j !== null ? ys[j] : undefined, itemPath, `${label}${itemName} · `));
      }
      continue;
    }
    const fx = x === undefined ? new Map() : flatten({ [k]: x }, path, label);
    const fy = y === undefined ? new Map() : flatten({ [k]: y }, path, label);
    for (const q of [...new Set([...fx.keys(), ...fy.keys()])]) {
      const l = fx.get(q), r = fy.get(q);
      if (l?.value === r?.value || (empty(l?.value) && empty(r?.value))) continue;
      out.push({ path: q, label: (r ?? l)!.label, before: l?.value, after: r?.value });
    }
  }
  if (path) return out;
  // urut mengikuti urutan jalur (item daftar berurutan; item lama yang dihapus di akhir daftarnya)
  const order = (s: string) => s.replace(/lama(\d+)/g, "9999$1").replace(/\d+/g, (d) => d.padStart(4, "0"));
  return out.sort((m, n) => order(m.path).localeCompare(order(n.path)));
}

/** Perbedaan terstruktur dari before (null = belum ada) ke after. */
export function diffDocuments(before: RepoDocument | null, after: RepoDocument): DocDiff {
  const b = before ?? { ...after, name: after.name, profiles: [], vars: [], nodes: [], edges: [] };
  const old = new Map(b.nodes.map((n) => [n.id, n]));
  const now = new Map(after.nodes.map((n) => [n.id, n]));
  const nodes: NodeDiff[] = [];
  const nameOf = (n: RepoNode) => String(n.data.name ?? n.id);
  for (const n of after.nodes) {
    const p = old.get(n.id);
    if (!p) {
      nodes.push({ id: n.id, type: n.type, name: nameOf(n), status: "added", moved: false, after: n, fields: fieldChanges(undefined, n.data) });
      continue;
    }
    const fields = fieldChanges(p.data, n.data);
    if (p.type !== n.type) fields.unshift({ path: "type", label: "jenis kartu", before: TYPE_LABELS[p.type] ?? p.type, after: TYPE_LABELS[n.type] ?? n.type });
    const moved = p.position.x !== n.position.x || p.position.y !== n.position.y;
    nodes.push({ id: n.id, type: n.type, name: nameOf(n), status: fields.length ? "changed" : moved ? "moved" : "same", moved, before: p, after: n, fields });
  }
  for (const n of b.nodes) {
    if (!now.has(n.id)) nodes.push({ id: n.id, type: n.type, name: nameOf(n), status: "removed", moved: false, before: n, fields: fieldChanges(n.data, undefined) });
  }
  const key = (e: { from: string; to: string }) => `${e.from}>${e.to}`;
  const oldEdges = new Set(b.edges.map(key)), newEdges = new Set(after.edges.map(key));
  const edges: EdgeDiff[] = [
    ...after.edges.map((e) => ({ from: e.from, to: e.to, status: oldEdges.has(key(e)) ? ("same" as const) : ("added" as const) })),
    ...b.edges.filter((e) => !newEdges.has(key(e))).map((e) => ({ from: e.from, to: e.to, status: "removed" as const })),
  ];
  const vars: FieldChange[] = [];
  const oldVars = new Map(b.vars.map((v) => [v.name, v])), newVars = new Map(after.vars.map((v) => [v.name, v]));
  const varText = (v: RepoVar) => (v.secret ? "(rahasia)" : [v.value, ...Object.entries(v.values).map(([k, x]) => `${k}: ${x}`)].filter(Boolean).join(" · "));
  for (const v of after.vars) {
    const p = oldVars.get(v.name);
    if (!p) vars.push({ path: `vars.${v.name}`, label: `{{${v.name}}}`, after: varText(v) });
    else if (JSON.stringify(p) !== JSON.stringify(v)) vars.push({ path: `vars.${v.name}`, label: `{{${v.name}}}`, before: varText(p), after: v.secret && p.secret ? "(rahasia; nilainya tidak disimpan di repo)" : varText(v) });
  }
  for (const v of b.vars) if (!newVars.has(v.name)) vars.push({ path: `vars.${v.name}`, label: `{{${v.name}}}`, before: varText(v) });
  const count = (s: DiffStatus) => nodes.filter((n) => n.status === s).length;
  const counts = {
    added: count("added"), removed: count("removed"), changed: count("changed"), moved: nodes.filter((n) => n.moved).length,
    edgesAdded: edges.filter((e) => e.status === "added").length, edgesRemoved: edges.filter((e) => e.status === "removed").length, vars: vars.length,
  };
  const diff: DocDiff = {
    name: before && before.name !== after.name ? { before: before.name, after: after.name } : undefined,
    profiles: before && JSON.stringify(before.profiles) !== JSON.stringify(after.profiles) ? { before: before.profiles, after: after.profiles } : undefined,
    nodes, edges, vars, counts, same: false,
  };
  diff.same = !!before && !diff.name && !diff.profiles && !counts.added && !counts.removed && !counts.changed && !counts.edgesAdded && !counts.edgesRemoved && !counts.vars;
  return diff;
}

const short = (v: string | undefined) => {
  if (v === undefined) return "(tidak ada)";
  const s = v.replace(/\s+/g, " ");
  return `“${s.length > 60 ? `${s.slice(0, 59)}…` : s}”`;
};

const ITEM_WORD: Record<string, string> = { columns: "kolom", queries: "query", conditions: "kondisi", extracts: "nilai", items: "variabel", steps: "langkah", saves: "simpan" };

/**
 * Daftar perubahan dari before (versi resmi; null = belum ada) ke after (versi baru), dalam bahasa biasa.
 * Contoh: "Kartu Generate File “File transfer”: kolom 1 (Nomor Aplikasi) · isi: “APP…” → “L000…”".
 */
export function describeChanges(before: RepoDocument | null, after: RepoDocument): string[] {
  if (!before) {
    return [
      `Skenario baru: ${after.nodes.length} kartu, ${after.edges.length} sambungan.`,
      ...after.nodes.map((n) => {
        const items = Object.keys(ITEM_WORD)
          .map((k) => (Array.isArray(n.data[k]) ? `${(n.data[k] as unknown[]).length} ${ITEM_WORD[k]}` : ""))
          .filter(Boolean);
        return `${TYPE_LABELS[n.type] ?? n.type} “${String(n.data.name ?? n.id)}”${items.length ? ` (${items.join(", ")})` : ""}`;
      }),
    ];
  }
  const d = diffDocuments(before, after);
  const out: string[] = [];
  if (d.name) out.push(`Nama workflow: ${short(d.name.before)} → ${short(d.name.after)}`);
  const label = (n: NodeDiff) => `Kartu ${TYPE_LABELS[n.type] ?? n.type} “${n.name}”`;
  for (const n of d.nodes) {
    if (n.status === "added") out.push(`${label(n)} ditambah`);
    else if (n.status === "removed") out.push(`${label(n)} dihapus`);
    else for (const line of compactFields(n.fields)) out.push(`${label(n)}: ${line}`);
  }
  const name = (id: string) => d.nodes.find((n) => n.id === id)?.name ?? id;
  for (const e of d.edges) {
    if (e.status === "added") out.push(`Sambungan ditambah: “${name(e.from)}” → “${name(e.to)}”`);
    if (e.status === "removed") out.push(`Sambungan dihapus: “${name(e.from)}” → “${name(e.to)}”`);
  }
  for (const v of d.vars) {
    if (v.before === undefined) out.push(`Variabel workflow ditambah: ${v.label}`);
    else if (v.after === undefined) out.push(`Variabel workflow dihapus: ${v.label}`);
    else out.push(`Variabel workflow ${v.label}: ${short(v.before)} → ${short(v.after)}`);
  }
  if (d.profiles) out.push(`Profil: ${d.profiles.before.join(", ") || "-"} → ${d.profiles.after.join(", ") || "-"}`);
  if (d.counts.moved) out.push(`Posisi ${d.counts.moved} kartu digeser`);
  return out;
}

/** Baris perubahan ringkas: item daftar yang seluruhnya baru / hilang ditulis satu baris saja. */
export function compactFields(fields: FieldChange[]): string[] {
  const item = (f: FieldChange) => f.path.match(/^(.*\.(?:lama)?\d+)\./)?.[1];
  const groups = new Map<string, FieldChange[]>();
  for (const f of fields) {
    const k = item(f);
    if (k) groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  const out: string[] = [];
  const done = new Set<string>();
  for (const f of fields) {
    const k = item(f);
    const g = k ? groups.get(k)! : [];
    if (k && g.every((x) => x.before === undefined)) {
      if (!done.has(k)) out.push(`${f.label.split(" · ").slice(0, -1).join(" · ")} ditambah`);
      done.add(k);
    } else if (k && g.every((x) => x.after === undefined)) {
      if (!done.has(k)) out.push(`${f.label.split(" · ").slice(0, -1).join(" · ")} dihapus`);
      done.add(k);
    } else out.push(`${f.label}: ${short(f.before)} → ${short(f.after)}`);
  }
  return out;
}
