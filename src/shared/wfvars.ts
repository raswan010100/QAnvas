// Variabel bawaan (selalu ada di setiap run) dan variabel workflow (diatur di menu Variabel,
// berlaku untuk semua kartu sejak awal run, bisa berbeda per profil lingkungan DEV/SIT/UAT).
import { GENERATOR_NAMES } from "./pattern";

export interface WorkflowVar {
  name: string;
  /** nilai bawaan (dipakai kalau profil aktif tidak punya nilai sendiri) */
  value: string;
  /** nilai per profil, misal { UAT: "/data/uat" } */
  values?: Record<string, string>;
  /** rahasia: tidak dikirim ke browser, tidak ikut export, disamarkan di log */
  secret?: boolean;
}

export const BUILTIN_VARS = [
  { name: "hari_ini", desc: "tanggal hari ini (YYYY-MM-DD)", example: "2026-12-14" },
  { name: "sekarang", desc: "tanggal dan jam saat run dimulai", example: "2026-12-14 20:30:15" },
  { name: "tahun", desc: "tahun ini", example: "2026" },
  { name: "bulan", desc: "bulan ini (2 digit)", example: "12" },
  { name: "hari", desc: "tanggal hari ini (2 digit)", example: "14" },
  { name: "jam", desc: "jam saat run dimulai (2 digit, 00–23)", example: "21" },
  { name: "menit", desc: "menit saat run dimulai (2 digit)", example: "05" },
  { name: "detik", desc: "detik saat run dimulai (2 digit)", example: "09" },
  { name: "run_id", desc: "ID run ini (unik)", example: "ba391ef66c6f3998" },
  { name: "workflow", desc: "nama workflow", example: "Uji saldo nasabah" },
  { name: "profil", desc: "profil lingkungan yang dipakai (kosong kalau tanpa profil)", example: "UAT" },
] as const;
export const BUILTIN_NAMES: Set<string> = new Set(BUILTIN_VARS.map((v) => v.name));

/** Nilai variabel bawaan untuk satu run. */
export function builtinValues(p: { runId: string; workflow: string; profile: string; now?: Date }) {
  const d = p.now ?? new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  const ymd = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const hms = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  return {
    hari_ini: ymd,
    sekarang: `${ymd} ${hms}`,
    tahun: String(d.getFullYear()),
    bulan: two(d.getMonth() + 1),
    hari: two(d.getDate()),
    jam: two(d.getHours()),
    menit: two(d.getMinutes()),
    detik: two(d.getSeconds()),
    run_id: p.runId,
    workflow: p.workflow,
    profil: p.profile,
  };
}

/** Nilai mentah variabel untuk profil tertentu (sebelum {{…}} di dalamnya diganti). */
export function rawValue(v: WorkflowVar, profile: string | undefined) {
  const own = profile ? v.values?.[profile] : undefined;
  return own !== undefined && own !== "" ? own : v.value;
}


const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Pesan kesalahan pengaturan variabel workflow (nama kosong/ganda/bentrok dengan variabel bawaan). */
export function varProblems(vars: WorkflowVar[] = []): string[] {
  const p: string[] = [];
  const seen = new Set<string>();
  vars.forEach((v, i) => {
    const n = (v.name || "").trim();
    if (!n) p.push(`variabel ke-${i + 1}: nama kosong`);
    else if (!NAME.test(n)) p.push(`"${n}": pakai huruf, angka, garis bawah; tidak diawali angka`);
    else if (BUILTIN_NAMES.has(n)) p.push(`"${n}" sudah dipakai variabel bawaan`);
    else if (GENERATOR_NAMES.has(n)) p.push(`"${n}" dipakai untuk pembuat nilai {{${n}:…}}, pakai nama lain`);
    else if (seen.has(n)) p.push(`"${n}" ditulis lebih dari sekali`);
    seen.add(n);
  });
  return p;
}
