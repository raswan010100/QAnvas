"use client";
// Pustaka nilai: penjelasan lengkap semua nilai yang bisa dipakai di dalam {{ }} — variabel bawaan,
// pembuat nilai, format, data acak realistis, variabel workflow, dan variabel dari run terakhir.
// Contoh hasilnya dihitung langsung saat jendela dibuka, jadi tanggal dan jam sesuai hari ini.
import { useMemo, useState } from "react";
import { Check, Copy, Search } from "lucide-react";
import { applyFormat, FORMAT_FILTERS, FORMAT_GROUPS, parseFilters } from "@/shared/format";
import { parsePattern, PATTERN_TOKENS, samplePattern } from "@/shared/pattern";
import { BUILTIN_VARS, builtinValues } from "@/shared/wfvars";
import { FAKE_TYPES } from "@/shared/constants";
import { Dialog } from "@/components/ui/dialog";
import { useEditor } from "@/stores/editor";

type SectionId = "builtin" | "generator" | "reference" | "format" | "fake" | "workflow" | "run";

const SECTIONS: { id: SectionId; label: string; intro: string }[] = [
  { id: "builtin", label: "Variabel bawaan", intro: "Selalu ada nilainya tanpa perlu dibuat. Diambil sekali saat run dimulai, jadi sama di semua kartu dalam satu run." },
  { id: "generator", label: "Pembuat nilai", intro: "Ditulis dengan titik dua. Membuat nilai baru di setiap tempat dipakai; di Generate File berbeda di setiap baris. Untuk nilai acak yang harus sama di beberapa kartu, buat sekali di kartu Set Variabel." },
  { id: "reference", label: "Rujukan nilai", intro: "Cara mengambil nilai variabel, isi tabel, dan kolom lain." },
  { id: "format", label: "Format", intro: "Ditulis setelah tanda | di dalam {{ }}, boleh berantai dari kiri ke kanan: {{saldo|desimal:2|pad:14}}. Sama dengan pilihan di tombol “+ Tambah format”." },
  { id: "fake", label: "Data acak realistis", intro: "Khusus kolom Generate File dengan jenis isi “Data acak realistis”. Datanya berbahasa Indonesia dan berbeda di setiap baris." },
  { id: "workflow", label: "Variabel workflow", intro: "Dibuat di tombol Variabel di toolbar. Berlaku untuk semua kartu sejak awal run; nilainya bisa berbeda per profil lingkungan." },
  { id: "run", label: "Dari run terakhir", intro: "Variabel yang dibuat kartu (Database, Baca File, Set Variabel, Hit API, …) pada run terakhir, beserta nilainya." },
];

interface Entry {
  section: SectionId;
  /** yang disalin saat tombol salin ditekan */
  token: string;
  title: string;
  desc: string;
  /** contoh penulisan dan hasilnya */
  examples?: [string, string][];
  notes?: string[];
  /** label kecil di kanan, misal grup format atau tipe nilai */
  tag?: string;
}

/** Contoh pemakaian variabel bawaan (hasilnya dihitung dari nilai hari ini). */
const BUILTIN_USES: Record<string, { uses: string[]; notes?: string[] }> = {
  hari_ini: {
    uses: ["|tanggal:DDMMYYYY", "|tanggal:DD MMMM YYYY", "|tambahhari:-1", "|tambahminggu:1", "|tambahbulan:1", "|tambahbulan:-3|tanggal:YYYYMMDD", "|tambahtahun:-17"],
    notes: [
      "Geser tanggal: |tambahhari:N, |tambahminggu:N, |tambahbulan:N, |tambahtahun:N (negatif = mundur). Bisa digabung, misal |tambahtahun:1|tambahbulan:2.",
      "Tanggal 29–31 yang digeser bulan/tahun jadi akhir bulan kalau bulan tujuannya lebih pendek: 31 Jan + 1 bulan = 28 Feb.",
    ],
  },
  sekarang: { uses: ["|tanggal:YYYYMMDDHHmmss", "|tanggal:DD/MM/YYYY HH:mm"] },
  tahun: { uses: ["|akhir:2"], notes: ["|akhir:2 mengambil dua digit terakhir tahun."] },
  bulan: { uses: [] },
  hari: { uses: [] },
  jam: { uses: [], notes: ["Gabungkan untuk jam lengkap: {{jam}}{{menit}}{{detik}} → misal 210509."] },
  menit: { uses: [] },
  detik: { uses: [] },
  run_id: { uses: ["|besar", "|potong:8"], notes: ["Berbeda di setiap run; berguna untuk nama file atau nomor referensi yang tidak boleh sama."] },
  workflow: { uses: ["|besar"] },
  profil: { uses: ["|kecil"], notes: ["Kosong kalau workflow tidak memakai profil. Contoh: folder per lingkungan /data/{{profil|kecil}}/incoming."] },
};

const FAKE_EXAMPLES: Record<string, string> = {
  name: "Budi Santoso",
  firstName: "Sari",
  email: "rina.putri@example.com",
  phone: "0812-3456-7890",
  address: "Jl. Merdeka No. 12, Bandung",
  city: "Surabaya",
  company: "PT Maju Bersama",
  username: "andi_wijaya",
  uuid: "6f1c2a9e-3b7d-4e0a-9c1f-2d8e5b7a4c10",
  word: "laporan",
  sentence: "Data nasabah sudah diperbarui.",
};

/** Hasil format untuk contoh; pesan error kalau formatnya salah tulis. */
function formatted(value: unknown, filters: string): string {
  try {
    const { steps, errors } = parseFilters(filters.split("|").filter(Boolean));
    if (errors.length) return `⚠ ${errors[0]}`;
    return String(applyFormat(value, steps));
  } catch (e) {
    return `⚠ ${e instanceof Error ? e.message : String(e)}`;
  }
}

function buildEntries(workflow: ReturnType<typeof useEditor.getState>["workflow"], vars: ReturnType<typeof useEditor.getState>["vars"]): Entry[] {
  const now = builtinValues({ runId: "a1b2c3d4e5f60789", workflow: workflow.name || "Workflow saya", profile: workflow.profile || "UAT" }) as Record<string, unknown>;
  const entries: Entry[] = [];

  for (const b of BUILTIN_VARS) {
    const info = BUILTIN_USES[b.name] ?? { uses: [] };
    entries.push({
      section: "builtin",
      token: `{{${b.name}}}`,
      title: b.name,
      desc: b.desc,
      examples: [[`{{${b.name}}}`, String(now[b.name] ?? "")], ...info.uses.map((u): [string, string] => [`{{${b.name}${u}}}`, formatted(now[b.name], u)])],
      notes: info.notes,
    });
  }

  for (const t of PATTERN_TOKENS.slice(0, -3)) {
    const { tokens, errors } = parsePattern(t.example[0]);
    const live = errors.length ? t.example[1] : [0, 1, 2].map((r) => samplePattern(tokens, r)).join(", ");
    entries.push({ section: "generator", token: t.insert || t.token, title: t.token, desc: t.desc, examples: [[t.example[0], live]] });
  }
  entries.push({
    section: "generator",
    token: "L00003{{acak:13}}",
    title: "Gabungan",
    desc: "Teks biasa dan beberapa pembuat nilai boleh digabung bebas.",
    examples: [
      ["L00003{{acak:13}}", "L000038264019375521"],
      ["INV-{{tahun}}{{bulan}}-{{urut:4}}", `INV-${now.tahun}${now.bulan}-0001`],
      ["{{huruf:2}}{{acak:6|pad:8}}", "QK00482913"],
    ],
    notes: ["Format juga berlaku untuk pembuat nilai, misal {{acak:3|pad:6}} → 000482."],
  });

  entries.push(
    { section: "reference", token: "{{nama}}", title: "{{nama}}", desc: "Nilai variabel. Kalau isian hanya berisi satu {{nama}}, nilai aslinya dipakai (angka tetap angka, daftar tetap daftar).", examples: [["Halo {{nama}}", "Halo Budi"]] },
    { section: "reference", token: "{{objek.properti}}", title: "{{objek.properti}}", desc: "Properti dari objek, misalnya respons JSON Hit API yang disimpan seluruhnya.", examples: [["{{respon.data.status}}", "SUCCESS"]] },
    { section: "reference", token: "{{daftar[0]}}", title: "{{daftar[0]}}", desc: "Item ke-N dari daftar, mulai dari 0.", examples: [["{{nama_list[0]}}", "Budi"], ["{{nasabah.nama[1]}}", "Sari"]] },
    {
      section: "reference",
      token: "{{tabel.kolom}}",
      title: "{{tabel.kolom}}",
      desc: "Satu kolom dari variabel tabel (misal hasil Database “Seluruh tabel” atau Baca File “Seluruh tabel”).",
      examples: [["{{nasabah.nama}}", "Budi, Sari, Andi (seluruh kolom)"]],
      notes: ["Di Generate File, {{nasabah.nama}} berarti nama di baris yang sama: baris 1 Budi, baris 2 Sari, dan seterusnya.", "Kalau ada beberapa kolom bernama sama, yang dipakai kolom terakhir."],
    },
    { section: "reference", token: "{{nama kolom}}", title: "{{nama kolom}} (Generate File)", desc: "Di kolom Teks / pola: nilai kolom lain yang posisinya di atas, di baris yang sama. Didahulukan dari variabel yang bernama sama.", examples: [["Pelanggan {{Nama}} ({{ID}})", "Pelanggan Budi (1001)"]] },
  );

  for (const f of FORMAT_FILTERS) {
    const group = FORMAT_GROUPS.find((g) => g.id === f.group)?.label ?? "";
    const write = f.arg ? `|${f.name}:${f.initial ?? f.arg.placeholder ?? "…"}` : `|${f.name}`;
    entries.push({
      section: "format",
      token: write,
      title: `${f.label} · |${f.name}${f.arg ? `:${f.arg.label}` : ""}`,
      desc: f.desc,
      tag: group,
      examples: [[`{{nilai|${f.example[1]}}}  (nilai = ${f.example[0] || "kosong"})`, f.example[2]]],
    });
  }

  for (const [key, label] of Object.entries(FAKE_TYPES)) {
    entries.push({ section: "fake", token: label, title: label, desc: `Pilihan “${label}” di kolom Data acak realistis.`, examples: [["contoh", FAKE_EXAMPLES[key] ?? ""]] });
  }

  for (const v of workflow.vars ?? []) {
    if (!v.name) continue;
    const show = (x: string | undefined) => (v.secret ? "•••••• (rahasia)" : x || "(kosong)");
    const perProfile = (workflow.profiles ?? []).map((p): [string, string] => [`profil ${p}`, show(v.values?.[p] || v.value)]);
    entries.push({
      section: "workflow",
      token: `{{${v.name}}}`,
      title: v.name,
      desc: v.secret ? "Variabel rahasia: nilainya tidak dikirim ke browser, tidak ikut Export, dan disamarkan di log." : "Variabel workflow.",
      tag: v.secret ? "rahasia" : undefined,
      examples: [["nilai bawaan", show(v.value)], ...perProfile],
    });
  }

  for (const [name, v] of Object.entries(vars)) {
    const first = (v.sample?.[0] ?? [])[0];
    const table = v.type === "tabel";
    const list = v.type === "daftar";
    entries.push({
      section: "run",
      token: `{{${name}}}`,
      title: name,
      desc: table
        ? `Tabel ${v.count ?? "?"} baris, kolom: ${(v.columns ?? []).join(", ")}.`
        : list
          ? `Daftar ${v.count ?? "?"} item.`
          : `Satu nilai (${v.type}).`,
      tag: v.type,
      examples: [
        [`{{${name}}}`, v.preview],
        ...(list ? [[`{{${name}[0]}}`, String(first ?? "item pertama")] as [string, string]] : []),
        ...(table
          ? (v.columns ?? []).slice(0, 6).map((c, i): [string, string] => [`{{${name}.${c}}}`, `seluruh kolom ${c}${v.sample?.[0] ? `, misal ${String(v.sample[0][i] ?? "")}` : ""}`])
          : []),
      ],
      notes: table ? [`Di Generate File: {{${name}.${v.columns?.[0] ?? "kolom"}}} = nilai di baris yang sama.`] : list ? ["Di Generate File, kolom jenis “Dari variabel” mengambil satu item per baris."] : undefined,
    });
  }
  return entries;
}

export function LibraryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workflow = useEditor((s) => s.workflow);
  const vars = useEditor((s) => s.vars);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<SectionId | "all">("all");
  const [copied, setCopied] = useState("");
  // dihitung ulang setiap kali jendela dibuka, supaya contoh tanggal/jam sesuai saat ini
  const entries = useMemo(() => (open ? buildEntries(workflow, vars) : []), [open, workflow, vars]);

  const q = query.trim().toLowerCase();
  const visible = entries.filter(
    (e) =>
      (section === "all" || e.section === section) &&
      (!q || [e.token, e.title, e.desc, e.tag, ...(e.notes ?? []), ...(e.examples ?? []).flat()].some((x) => x?.toLowerCase().includes(q))),
  );
  const count = (id: SectionId) => entries.filter((e) => e.section === id).length;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // izin clipboard ditolak: biarkan pengguna menyalin manual dari teksnya
    }
    setCopied(text);
    window.setTimeout(() => setCopied((c) => (c === text ? "" : c)), 1200);
  }

  return (
    <Dialog open={open} onClose={onClose} wide title="Pustaka nilai">
      <div className="flex min-h-0 flex-col gap-3">
        <p className="text-[13px] text-muted">
          Semua nilai yang bisa dipakai di dalam <code className="font-mono text-ink">{"{{ }}"}</code>, di kartu mana pun. Klik ikon salin, lalu tempel di isian kartu.
        </p>
        <div className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 focus-within:border-accent">
          <Search className="size-4 flex-none text-muted" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari: tanggal, acak, rupiah, pad, nasabah…"
            aria-label="Cari di pustaka"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
          {q && <span className="text-xs text-muted">{visible.length} hasil</span>}
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {[{ id: "all" as const, label: "Semua", n: entries.length }, ...SECTIONS.map((s) => ({ id: s.id, label: s.label, n: count(s.id) }))].map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={section === s.id}
              onClick={() => setSection(s.id)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${section === s.id ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-ink"}`}
            >
              {s.label} <span className="opacity-70">{s.n}</span>
            </button>
          ))}
        </div>

        <div className="-mr-2 max-h-[60vh] min-h-0 space-y-5 overflow-auto pr-2">
          {SECTIONS.filter((s) => section === "all" || s.id === section).map((s) => {
            const items = visible.filter((e) => e.section === s.id);
            if (!items.length && (q || section === "all")) return null;
            return (
              <section key={s.id}>
                <h3 className="font-display text-sm font-semibold">{s.label}</h3>
                <p className="mb-2 text-[12.5px] text-muted">{s.intro}</p>
                {!items.length && (
                  <p className="rounded-lg border border-dashed border-line px-3 py-2 text-[12.5px] text-muted">
                    {s.id === "workflow" ? "Belum ada variabel workflow. Buat di tombol Variabel di toolbar." : s.id === "run" ? "Belum ada. Jalankan workflow dulu (▶ di kartu Start)." : "Tidak ada."}
                  </p>
                )}
                <div className="grid gap-2 md:grid-cols-2">
                  {items.map((e) => (
                    <article key={`${e.section}:${e.title}:${e.token}`} className="min-w-0 rounded-lg border border-line bg-canvas p-2.5">
                      <div className="flex items-start gap-2">
                        <code className="min-w-0 flex-1 break-all font-mono text-[13px] font-semibold text-accent">{e.title}</code>
                        {e.tag && <span className="flex-none rounded bg-line/70 px-1.5 py-0.5 text-[10.5px] text-muted">{e.tag}</span>}
                        <button
                          type="button"
                          onClick={() => copy(e.token)}
                          className="grid size-6 flex-none place-items-center rounded text-muted hover:bg-line/60 hover:text-ink"
                          title={`Salin ${e.token}`}
                          aria-label={`Salin ${e.token}`}
                        >
                          {copied === e.token ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                        </button>
                      </div>
                      <p className="mt-0.5 text-[12.5px]">{e.desc}</p>
                      {e.examples && e.examples.length > 0 && (
                        <dl className="mt-1.5 space-y-0.5 font-mono text-[11.5px]">
                          {e.examples.map(([a, b], i) => (
                            <div key={i} className="flex min-w-0 gap-1.5">
                              <dt className="min-w-0 shrink truncate text-muted" title={a}>{a}</dt>
                              <span className="flex-none text-muted">→</span>
                              <dd className="min-w-0 flex-1 truncate text-ink" title={b}>{b}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {e.notes?.map((n) => <p key={n} className="mt-1 text-[11.5px] text-muted">{n}</p>)}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
          {q && !visible.length && <p className="text-sm text-muted">Tidak ada yang cocok dengan “{query}”.</p>}
        </div>
      </div>
    </Dialog>
  );
}

/** Buka Pustaka dari mana saja (misal dari petunjuk variabel di panel kanan). */
export const openLibrary = () => window.dispatchEvent(new Event("qa-open-library"));
