// Deteksi query "hanya baca". Dipakai UI (tanda ⚠ di kartu) dan server (penolakan sebelum dijalankan).

const READ_START = /^(select|with|show|explain|describe|desc|pragma|values)\b/i;
const WRITE_WORD = /\b(insert|update|delete|merge|drop|alter|create|truncate|grant|revoke|exec|execute|into)\b/i;

export function stripComments(sql: string): string {
  return String(sql || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ")
    .trim();
}

export const startsAsRead = (sql: string) => READ_START.test(stripComments(sql));

/** Diawali SELECT/WITH/SHOW/…, satu statement, tanpa kata kunci penulisan di luar teks bertanda kutip. */
export function isReadOnlySql(sql: string): boolean {
  const s = stripComments(sql).replace(/;\s*$/, "");
  if (!READ_START.test(s)) return false;
  if (s.includes(";")) return false;
  const noStrings = s.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  return !WRITE_WORD.test(noStrings.replace(READ_START, ""));
}
