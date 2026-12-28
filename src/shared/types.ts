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
  | "setvar"
  | "loop";

export type Protocol = "sftp" | "ftp" | "ftps" | "http";
export type Destination = "run" | "folder";

export interface StartData {
  name: string;
  /** test case TestRail yang diwakili alur ini, misal "C4076, C4077" */
  testrailCases?: string;
  /** kirim hasil run ke TestRail otomatis (bawaan: ya, kalau ada case) */
  testrailSend?: boolean;
}

/** Pengaturan TestRail per project (dari server; apiKey selalu "********" atau kosong). */
export interface TestRailSettings extends SettingOrigin {
  url: string;
  user: string;
  apiKey: string;
  /** id project & suite di TestRail */
  projectId: string;
  suiteId: string;
  /** new = buat Test Run baru setiap run; existing = kirim ke runId */
  runMode: "new" | "existing";
  runId: string;
  /** awalan nama Test Run baru */
  runName: string;
  /** lampirkan report HTML/PDF & screenshot langkah gagal */
  attach: boolean;
  configured: boolean;
  /** project QAnvas lain yang kredensialnya boleh dipinjam (tanpa API key) */
  keySources?: { id: string; name: string; url: string }[];
}

/** Catatan pengiriman hasil sebuah run QAnvas ke TestRail. */
export interface TestRailSent {
  runId: number;
  url: string;
  sentAt: string;
  cases: number[];
  status: string;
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
  /** nama langkah pilihan pengguna, misal "Klik tombol login" (untuk header, log, screenshot) */
  label?: string;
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

/** Cara mengulang isi kotak Ulangi. */
export type LoopMode = "rows" | "count" | "until";

/**
 * Kotak "Ulangi": bingkai di kanvas; kartu di dalamnya dijalankan berulang.
 * rows = sekali untuk setiap baris tabel / item daftar, count = N kali, until = sampai berhasil.
 */
export interface LoopData {
  name: string;
  mode: LoopMode;
  /** rows: nama variabel tabel / daftar, misal users (dari Baca File, Database, Set Variabel) */
  source: string;
  /** rows: nama variabel untuk baris yang sedang diproses, misal baris → {{baris.username}} */
  rowVar: string;
  /** count: jumlah putaran (angka atau {{variabel}}) */
  count: number | string;
  /** until: maksimal percobaan */
  maxTries: number | string;
  /** jeda antar putaran (detik), dipakai juga oleh until */
  delaySec: number | string;
  /** saat sebuah putaran gagal: lanjut ke putaran berikutnya, atau hentikan run */
  onFail: "continue" | "stop";
  /** tutup browser di awal setiap putaran (mis. login dengan akun berbeda) */
  freshBrowser: boolean;
  /** ukuran bingkai di kanvas */
  width: number;
  height: number;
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
  loop: LoopData;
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
  /** project tempat workflow ini berada (menentukan repo & folder report); kosong = Default */
  project?: string;
  /** folder di dalam project, misal "Login/Valid" ("" = langsung di project) */
  folder?: string;
  /** dibuka dari komputer: lokasi file-nya (perubahan langsung ditulis ke sana) */
  disk?: { path: string; kind: "folder" | "file" };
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

export interface RepoSettings extends SettingOrigin {
  provider: "gitlab" | "github";
  url: string;
  project: string;
  branch: string;
  folder: string;
  /** selalu "********" atau kosong di browser */
  token: string;
  configured: boolean;
  /** tingkat lain (project / folder / file) yang tokennya boleh dipinjam (tanpa token-nya); hanya dari GET pengaturan */
  tokenSources?: { id: string; name: string; provider: "gitlab" | "github"; url: string }[];
}

/** Project: kumpulan workflow dengan koneksi repo dan folder report sendiri. */
export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: string | null;
  /** misal "TestRail · P3"; kosong kalau belum diatur */
  testrail?: string;
  /** jumlah workflow di project ini */
  workflows: number;
  /** misal "GitLab · qa/easycash"; kosong kalau repo belum diatur */
  repo: string;
  repoConfigured: boolean;
  isDefault: boolean;
  /** wadah file & folder di luar project (tidak tampil sebagai project; isinya di akar Explorer) */
  loose?: boolean;
  /** folder di komputer yang dibuka sebagai project ("Buka folder…"); kosong = project biasa */
  disk?: string;
  /** folder yang dibuat lewat Explorer (termasuk yang masih kosong) */
  folders: string[];
  /** folder report milik project */
  reportDir?: string;
  /** folder & file (id) yang mengatur sendiri, misal { "Login": ["repo", "report"] } */
  customFolders?: Record<string, SettingKind[]>;
  customFiles?: Record<string, SettingKind[]>;
}

/** Jenis pengaturan yang bisa diatur per project, folder, atau file. */
export type SettingKind = "repo" | "testrail" | "report";

/**
 * Asal pengaturan yang berlaku di sebuah tingkat (project › folder › file):
 * own = tingkat ini mengatur sendiri; owner = nama tingkat pemiliknya (misal folder “Login”);
 * ownerScope = alamat tingkat pemilik untuk menyimpan perubahan.
 */
export interface SettingOrigin {
  own?: boolean;
  owner?: string;
  ownerScope?: string;
  ownerLevel?: "project" | "folder" | "file";
}

export interface WorkflowSummary {
  id: string;
  name: string;
  updatedAt?: string;
  project?: string;
  folder?: string;
  /** dari komputer: "folder" = di folder yang dibuka, "file" = file yang dibuka sendiri */
  disk?: "folder" | "file";
  /** lokasi file di komputer (khusus dari disk) */
  path?: string;
}

export type NodeStatus = "running" | "ok" | "failed";
export type LogLevel = "info" | "ok" | "warn" | "error";

export type RunEvent =
  | { type: "log"; t: number; level: LogLevel; msg: string; nodeId?: string }
  | { type: "node"; nodeId: string; status: NodeStatus }
  | { type: "var"; name: string; vtype: string; preview: string; columns?: string[]; count?: number; sample?: unknown[][] }
  | { type: "done"; status: "passed" | "failed" }
  /** kemajuan kotak Ulangi: putaran ke-i dari n selesai */
  | { type: "loop"; nodeId: string; i: number; n: number; passed: number; failed: number; until?: boolean };

/** Kemajuan kotak Ulangi yang sedang / sudah berjalan, untuk ditampilkan di bingkainya. */
export interface LoopProgress {
  i: number;
  n: number;
  passed: number;
  failed: number;
  until?: boolean;
}
