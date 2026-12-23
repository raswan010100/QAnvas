// Membaca daftar case TestRail yang diketik pengguna, misal "C4076, C4077 4078".

/** Pisahkan teks jadi id case (angka). Token yang bukan case ID dikembalikan di `invalid`. */
export function parseCaseIds(text: string | undefined | null): { ids: number[]; invalid: string[] } {
  const ids: number[] = [];
  const invalid: string[] = [];
  for (const tok of String(text ?? "").split(/[\s,;]+/).filter(Boolean)) {
    const m = /^[Cc]?(\d{1,10})$/.exec(tok);
    if (!m) invalid.push(tok);
    else if (!ids.includes(Number(m[1]))) ids.push(Number(m[1]));
  }
  return { ids, invalid };
}

export const caseLabel = (id: number) => `C${id}`;
