// Tipe data workflow, dipakai bersama oleh UI dan server.
import type { ValueFormat } from "./format";
import type { WorkflowVar } from "./wfvars";

export type NodeType =
  | "start"
  | "upload"
  | "download"
  | "generate"
  | "database"
  | "scenario"
  | "readfile"
  | "verify"
  | "api"
  | "job"
  | "report"
  | "setvar";

export type Protocol = "sftp" | "ftp" | "ftps" | "http";
export type Destination = "run" | "folder";

export interface StartData {
  name: string;
}

export interface UploadData {
  name: string;
  source: "local" | "url" | "previous";
  fileId: string;
  fileName: string;
  fileUrl: string;
  protocol: Protocol;
  host: string;
  port: number | "";
  username: string;
  password: string;
  remotePath: string;
}

export interface DownloadData {
  name: string;
  protocol: Protocol;
  host: string;
  port: number | "";
  username: string;
  password: string;
  remoteFile: string;
  dest: Destination;
  localPath: string;
}

export type ColumnKind = "fixed" | "seq" | "pattern" | "fake" | "number" | "date" | "list" | "var";
export interface GenColumn {
  name: string;
  kind: ColumnKind;
  value?: string;
  start?: number | string;
  step?: number | string;
  fake?: string;
  min?: number | string;
  max?: number | string;
  dec?: number | string;
  from?: string;
  to?: string;
  format?: string;
  /** jenis "var": nama variabel daftar/tabel dan kolom yang diambil */
  varName?: string;
  varColumn?: string;
  /** panel "Format nilai" (semua jenis kecuali Pola), misal desimal tersirat + panjang tetap */
  fmt?: ValueFormat;
}
/** Kalau data variabel lebih sedikit dari jumlah baris file */
export type WhenShort = "blank" | "repeat" | "fail";
export interface GenerateData {
  name: string;
  format: "csv" | "xlsx" | "pdf";
  fileName: string;
  mode: "columns" | "manual";
  rows: number | string;
  /** "fixed" = pakai angka di rows; "var" = ikuti jumlah data variabel rowsFrom */
  rowsMode?: "fixed" | "var";
  rowsFrom?: string;
  whenShort?: WhenShort;
  seed: string;
  badPct: number | string;
  csvDelimiter: "," | ";" | "|" | "tab";
  header: boolean;
  bom: boolean;
  sheetName: string;
  pdfTitle: string;
  manual: string;
  columns: GenColumn[];
  dest: Destination;
  localPath: string;
}

export type DbType = "mysql" | "postgres" | "mssql" | "sqlite";
export interface DbQuery {
  sql: string;
  check: string;
  column: string;
  expect: string;
  saveVar?: string;
  saveMode?: "value" | "count" | "column" | "table" | "affected";
  saveColumn?: string;
}
export interface DatabaseData {
  name: string;
  dbType: DbType;
  host: string;
  port: number | "";
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  file: string;
  readOnly: boolean;
  queries: DbQuery[];
  saveAs: "none" | "csv" | "xlsx";
  fileName: string;
  dest: Destination;
  localPath: string;
}

export type StepAction =
  | "open"
  | "click"
  | "type"
  | "assertVisible"
  | "assertText"
  | "wait"
  | "get"
  | "style"
  | "table"
  | "download";
export interface ScenarioStep {
  action: StepAction;
  xpath: string;
  value: string;
  prop?: string;
  attr?: string;
  var?: string;
  /** screenshot setelah langkah ini: layar terlihat, satu halaman penuh, atau elemen XPath saja */
  shot?: "" | "screen" | "full" | "element";
  /** keterangan screenshot di report (kosong = nama langkah) */
  shotLabel?: string;
}
export interface ScenarioData {
  name: string;
  url: string;
  steps: ScenarioStep[];
  /** screenshot: di akhir (bawaan), setelah setiap langkah, atau hanya saat gagal */
  shots?: "end" | "each" | "fail";
  /** tampilkan browser saat berjalan (false/kosong = headless) */
  show?: boolean;
  /** jeda antar langkah saat ditampilkan */
  speed?: "normal" | "slow" | "slower";
}

export interface SetVarItem {
  var: string;
  /** sintaks lama (sebelum semuanya {{ }}); diabaikan dan dihapus saat workflow dikonversi */
  mode?: "text" | "pattern";
  value: string;
  fmt?: ValueFormat;
}
export interface SetVarData {
  name: string;
  items: SetVarItem[];
}

export interface ReportData {
  name: string;
  /** judul di report; kosong = nama workflow */
  title: string;
  fileName: string;
  html: boolean;
  pdf: boolean;
  /** tampilkan log setiap kartu */
  logs: boolean;
  /** tampilkan daftar variabel di akhir run */
  vars: boolean;
}

export interface ReadExtract {
  var: string;
  mode: string;
  row?: string;
  column?: string;
  findColumn?: string;
  findValue?: string;
  fn?: string;
  label?: string;
  pattern?: string;
  text?: string;
  jsonPath?: string;
  /** format nilai sebelum disimpan ke variabel (daftar: setiap item) */
  fmt?: ValueFormat;
}
export interface ReadFileData {
  name: string;
  source: "previous" | "path";
  path: string;
  header: boolean;
  sheet: string;
  extracts: ReadExtract[];
}

export interface VerifyCondition {
  left: string;
  op: string;
  right: string;
  trim?: boolean;
  ignoreCase?: boolean;
  numberOnly?: boolean;
  numFormat?: "auto" | "id" | "en";
  tolerance?: number | string;
  dateFormat?: string;
  /** format nilai kiri / kanan sebelum dibandingkan */
  fmtLeft?: ValueFormat;
  fmtRight?: ValueFormat;
}
export interface VerifyData {
  name: string;
  combine: "all" | "any";
  onFail: "stop" | "continue";
  conditions: VerifyCondition[];
}

export interface KeyValue {
  key: string;
  value: string;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
export interface ApiSave {
  var: string;
  source: "status" | "json" | "header" | "body" | "time";
  /** path JSON (data.items[0].id) atau nama header */
  path?: string;
}
export interface ApiData {
  name: string;
  method: HttpMethod;
  url: string;
  headers: KeyValue[];
  bodyType: "none" | "json" | "form" | "text";
  body: string;
  form: KeyValue[];
  authType: "none" | "basic" | "bearer";
  username: string;
  password: string;
  token: string;
  timeoutSec: number | string;
  failOnHttpError: boolean;
  saves: ApiSave[];
}

export interface JobSave {
  var: string;
  source: "stdout" | "stderr" | "exit" | "regex";
  pattern?: string;
}
export interface JobData {
  name: string;
  host: string;
  port: number | "";
  username: string;
  authType: "password" | "key";
  password: string;
  keyPath: string;
  passphrase: string;
  command: string;
  cwd: string;
  timeoutSec: number | string;
  expectExit: number | string;
  saves: JobSave[];
}

export interface NodeDataMap {
  start: StartData;
  upload: UploadData;
  download: DownloadData;
  generate: GenerateData;
  database: DatabaseData;
  scenario: ScenarioData;
  readfile: ReadFileData;
  verify: VerifyData;
  api: ApiData;
  job: JobData;
  report: ReportData;
  setvar: SetVarData;
}

export interface WorkflowNode<T extends NodeType = NodeType> {
  id: string;
  type: T;
  position: { x: number; y: number };
  data: NodeDataMap[T];
}

export interface Edge {
  from: string;
  to: string;
}

export interface Workflow {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: Edge[];
  /** variabel workflow (menu Variabel), berlaku untuk semua kartu */
  vars?: WorkflowVar[];
  /** profil lingkungan, misal ["DEV", "UAT"]; profile = yang dipakai saat run */
  profiles?: string[];
  profile?: string;
  /** versi sintaks isian (2 = semua {{ }}); workflow lama dikonversi saat dibuka */
  syntax?: number;
  /** keterkaitan dengan repo bersama (GitLab); diatur server lewat panel Repository */
  repo?: RepoLink;
  createdAt?: string;
  updatedAt?: string;
}

/** Versi resmi sebuah skenario di repo bersama. */
export interface RepoVersion {
  blob: string;
  /** nomor versi = jumlah perubahan file di branch resmi */
  number: number;
  commit: string;
  shortCommit: string;
  date: string;
  author: string;
  approvedBy: string[];
  mergedBy: string | null;
  mergeRequest: number | null;
}

export interface RepoLink {
  path: string;
  /** blob versi resmi terakhir yang diambil / disetujui (dasar perubahan lokal) */
  blob: string;
  version: RepoVersion | null;
  mr: { iid: number; url: string; branch: string; state: string; blob: string; mergedBy?: string | null; ref?: string; term?: string } | null;
}

export type RepoState = "official" | "behind" | "changed" | "diverged" | "review" | "new" | "conflict-name" | "remote-only";

export interface RepoItem {
  id: string | null;
  name: string;
  path: string;
  state: RepoState;
  version: RepoVersion | null;
  versionLabel: string;
  mr: RepoLink["mr"];
  mrHasNewChanges?: boolean;
  mrClosed?: boolean;
}

export interface RepoSettings {
  provider: "gitlab" | "github";
  url: string;
  project: string;
  branch: string;
  folder: string;
  /** selalu "********" atau kosong di browser */
  token: string;
  configured: boolean;
}

export interface WorkflowSummary {
  id: string;
  name: string;
  updatedAt?: string;
}

export type NodeStatus = "running" | "ok" | "failed";
export type LogLevel = "info" | "ok" | "warn" | "error";

export type RunEvent =
  | { type: "log"; t: number; level: LogLevel; msg: string; nodeId?: string }
  | { type: "node"; nodeId: string; status: NodeStatus }
  | { type: "var"; name: string; vtype: string; preview: string; columns?: string[]; count?: number; sample?: unknown[][] }
  | { type: "done"; status: "passed" | "failed" };
