// Label dan pilihan untuk semua kartu. Satu sumber untuk UI dan server.

export const PROTOCOL_PORTS = { sftp: 22, ftp: 21, ftps: 21, http: "" } as const;

// ---------- Skenario ----------
export const ACTIONS = {
  open: "Buka URL",
  click: "Klik",
  type: "Isi teks",
  assertVisible: "Pastikan terlihat",
  assertText: "Pastikan teks",
  wait: "Tunggu (ms)",
  get: "Ambil nilai",
  style: "Ambil gaya tulisan",
  table: "Ambil tabel",
  download: "Klik & download",
} as const;

export const GET_PROPS = {
  text: "Teks",
  value: "Nilai input",
  attr: "Atribut",
  count: "Jumlah elemen",
  visible: "Terlihat? (ya/tidak)",
  enabled: "Aktif? (ya/tidak)",
  checked: "Tercentang? (ya/tidak)",
  expr: "Hasil ekspresi XPath",
} as const;

export const NEEDS_XPATH = ["click", "type", "assertVisible", "assertText", "get", "style", "table", "download"];
export const NEEDS_VAR = ["get", "style", "table"];
export const NEEDS_VALUE: Record<string, string> = {
  open: "URL",
  type: "Teks",
  assertText: "Teks yang diharapkan",
  wait: "Durasi ms",
};

// ---------- Generate File ----------
export const COLUMN_KINDS = {
  pattern: "Teks / pola",
  seq: "Urutan",
  fake: "Data acak realistis",
  number: "Angka acak",
  date: "Tanggal acak",
  list: "Pilih dari daftar",
  var: "Dari variabel",
} as const;

export const WHEN_SHORT = {
  blank: "Kosongkan sisanya",
  repeat: "Ulang dari baris pertama",
  fail: "Gagalkan kartu",
} as const;

export const FAKE_TYPES = {
  name: "Nama lengkap",
  firstName: "Nama depan",
  email: "Email",
  phone: "No. telepon",
  address: "Alamat",
  city: "Kota",
  company: "Perusahaan",
  username: "Username",
  uuid: "UUID",
  word: "Kata",
  sentence: "Kalimat",
} as const;

export const CSV_DELIMITERS = {
  ",": "Koma ( , )",
  ";": "Titik koma ( ; ) — Excel Indonesia",
  "|": "Pipe ( | )",
  tab: "Tab",
} as const;

export const DATE_FORMATS = ["YYYY-MM-DD", "DD/MM/YYYY", "DD-MM-YYYY", "MM/DD/YYYY", "YYYYMMDD", "DDMMYYYY"];

// ---------- Database ----------
export const DB_TYPES = { mysql: "MySQL / MariaDB", postgres: "PostgreSQL", mssql: "SQL Server", sqlite: "SQLite" } as const;
export const DB_PORTS = { mysql: 3306, postgres: 5432, mssql: 1433, sqlite: "" } as const;

export const CHECKS = {
  none: "Tanpa cek",
  rowsEq: "Jumlah baris =",
  rowsGte: "Jumlah baris ≥",
  rowsLte: "Jumlah baris ≤",
  empty: "Hasil kosong",
  notEmpty: "Hasil tidak kosong",
  valueEq: "Nilai = (baris 1)",
  valueContains: "Nilai mengandung (baris 1)",
  affectedEq: "Baris terpengaruh =",
} as const;
export const CHECK_NEEDS_VALUE = ["rowsEq", "rowsGte", "rowsLte", "valueEq", "valueContains", "affectedEq"];
export const CHECK_NUMERIC = ["rowsEq", "rowsGte", "rowsLte", "affectedEq"];

export const SAVE_MODES = {
  value: "Nilai baris 1",
  count: "Jumlah baris",
  column: "Satu kolom (daftar)",
  table: "Seluruh tabel",
  affected: "Baris terpengaruh",
} as const;

// ---------- Baca File ----------
export const READ_MODES = {
  rows: "Jumlah baris",
  cell: "Nilai sel",
  lookup: "Cari baris lalu ambil kolom",
  agg: "Hitung kolom (SUM/MIN/MAX/…)",
  column: "Satu kolom (daftar)",
  table: "Seluruh tabel",
  after: "Teks setelah label",
  regex: "Pola (regex)",
  contains: "Mengandung teks (ya/tidak)",
  json: "Path JSON",
  text: "Seluruh isi teks",
  name: "Nama file",
  size: "Ukuran file (byte)",
} as const;

export const AGG_FNS = { sum: "SUM", avg: "Rata-rata", min: "MIN", max: "MAX", count: "Jumlah terisi", unique: "Jumlah unik" } as const;

// ---------- Verify ----------
export const OPS = {
  eq: "sama dengan",
  ne: "tidak sama dengan",
  contains: "mengandung",
  notContains: "tidak mengandung",
  startsWith: "diawali",
  endsWith: "diakhiri",
  regex: "cocok pola (regex)",
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  between: "di antara (min..max)",
  empty: "kosong",
  notEmpty: "tidak kosong",
  inList: "ada di daftar",
  notInList: "tidak ada di daftar",
  isEmail: "format email",
  isNumber: "berupa angka",
  isDate: "format tanggal",
  isUuid: "format UUID",
  lenEq: "panjang =",
  colorEq: "warna =",
  isBold: "tebal",
  isItalic: "miring",
  isStrike: "dicoret",
  isUnderline: "bergaris bawah",
  countEq: "jumlah item =",
  allUnique: "semua unik",
  sortedAsc: "terurut naik",
  sortedDesc: "terurut turun",
} as const;

export const OP_GROUPS: [string, (keyof typeof OPS)[]][] = [
  ["Teks", ["eq", "ne", "contains", "notContains", "startsWith", "endsWith", "regex"]],
  ["Angka", ["gt", "gte", "lt", "lte", "between"]],
  ["Keberadaan", ["empty", "notEmpty", "inList", "notInList"]],
  ["Format", ["isEmail", "isNumber", "isDate", "isUuid", "lenEq"]],
  ["Gaya tulisan", ["colorEq", "isBold", "isItalic", "isStrike", "isUnderline"]],
  ["Daftar / tabel", ["countEq", "allUnique", "sortedAsc", "sortedDesc"]],
];

export const NO_RIGHT = [
  "empty", "notEmpty", "isEmail", "isNumber", "isDate", "isUuid",
  "isBold", "isItalic", "isStrike", "isUnderline", "allUnique", "sortedAsc", "sortedDesc",
];
export const NUMERIC_OPS = ["gt", "gte", "lt", "lte", "between"];

// ---------- Hit API ----------
export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] as const;
export const BODY_TYPES = { none: "Tanpa body", json: "JSON", form: "Form (x-www-form-urlencoded)", text: "Teks biasa" } as const;
export const AUTH_TYPES = { none: "Tanpa auth", basic: "Basic (username + password)", bearer: "Bearer token" } as const;
export const API_SAVE_SOURCES = {
  json: "Nilai JSON (path)",
  status: "Status code",
  header: "Header respons",
  body: "Seluruh isi respons",
  time: "Waktu respons (ms)",
} as const;

// ---------- Hit Job (SSH) ----------
export const JOB_SAVE_SOURCES = {
  stdout: "Output (stdout)",
  regex: "Bagian output (regex)",
  exit: "Exit code",
  stderr: "Pesan error (stderr)",
} as const;

/** Field rahasia: disimpan di server, ke browser hanya dikirim ******** */
export const SECRET_FIELDS = ["password", "token", "passphrase"];
