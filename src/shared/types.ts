// Tipe data workflow, dipakai bersama oleh UI dan server.

export type NodeType =
  | "start"
  | "upload"
  | "download"
  | "generate"
  | "database"
  | "scenario"
  | "readfile"
  | "verify";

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

export type ColumnKind = "fixed" | "seq" | "pattern" | "fake" | "number" | "date" | "list";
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
}
export interface GenerateData {
  name: string;
  format: "csv" | "xlsx" | "pdf";
  fileName: string;
  mode: "columns" | "manual";
  rows: number | string;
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
}
export interface ScenarioData {
  name: string;
  url: string;
  steps: ScenarioStep[];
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
}
export interface VerifyData {
  name: string;
  combine: "all" | "any";
  onFail: "stop" | "continue";
  conditions: VerifyCondition[];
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
  createdAt?: string;
  updatedAt?: string;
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
  | { type: "var"; name: string; vtype: string; preview: string }
  | { type: "done"; status: "passed" | "failed" };
