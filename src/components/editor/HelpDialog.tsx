"use client";
import { NODE_METAS } from "@/components/nodes/metas";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { NodeType } from "@/shared/types";

const STEPS = [
  ["Tambah kartu", "Buka daftar kartu (ikon kotak-kotak di bilah paling kiri), lalu seret kartu ke kanvas atau klik dua kali kartu di daftar."],
  ["Sambungkan", "Tarik dari titik bulat di kanan sebuah kartu ke kartu berikutnya. Run berjalan mengikuti kabel, dimulai dari kartu Start."],
  ["Isi kartu", "Klik kartu untuk membuka isiannya di panel kanan. Tanda ⚠ di kartu berarti masih ada isian yang kurang."],
  ["Jalankan", "Tekan tombol ▶ di kartu Start. Yang dijalankan hanya kartu yang tersambung ke Start itu, jadi beberapa alur bisa disimpan dalam satu workflow dengan Start masing-masing. Beberapa alur Start bisa dijalankan bersamaan: tekan ▶ di Start lain tanpa menunggu yang pertama selesai. Prosesnya tampil di panel Log (diberi label dan bisa disaring per alur), dan setiap kartu berubah warna sesuai hasilnya."],
  ["Lihat hasil", "Klik link /runs/… di log untuk membuka screenshot atau file hasil. Tab Variabel menampilkan nilai yang diambil."],
];

const STATUS: [string, string][] = [
  ["border-warning", "Kuning: sedang berjalan"],
  ["border-success", "Hijau: berhasil"],
  ["border-danger", "Merah: gagal (penyebabnya ada di log)"],
];

const SHORTCUTS: [string, string][] = [
  ["Geser kanvas", "seret area kosong, atau scroll"],
  ["Zoom", "Ctrl/⌘ + scroll, pinch di trackpad, atau tombol − / + di pojok kanan bawah"],
  ["Explorer: project, folder, file", "ikon folder di bilah paling kiri. Repo GitLab/GitHub, TestRail, dan folder report diatur lewat klik kanan › Pengaturan di project, dan bisa diganti per folder (subproject) atau per file; yang di bawahnya otomatis ikut kecuali mengatur sendiri (ikon roda gigi). Folder ikut menjadi folder di repo saat diajukan; file berisi alur kartu dan dibuka dengan sekali klik. Klik kanan untuk membuat / mengganti nama / menghapus, seret untuk memindahkan, F2 ganti nama. Ikon di bawahnya membuka daftar kartu"],
  ["Buka folder / file dari komputer", "ikon Buka di atas Explorer (atau klik kanan area kosong): Buka folder… menjadikan folder di komputer sebagai project — setiap file *.qanvas.json di dalamnya (termasuk subfolder) jadi file alur; Buka file… membuka satu file. Perubahan langsung disimpan ke file aslinya, termasuk password & nilai rahasia (hati-hati kalau folder itu di-commit ke git). Membuat, mengganti nama, memindah, dan menghapus file/folder di Explorer juga terjadi di disk. Tutup folder / Tutup file hanya melepasnya dari QAnvas"],
  ["Zoom 100% / perbesar / perkecil", "Ctrl/⌘ + 0, Ctrl/⌘ +, Ctrl/⌘ −"],
  ["Lihat semua kartu", "tombol Paskan (ikon kotak) di pojok kanan bawah"],
  ["Pilih banyak kartu", "Shift + klik kartu, Shift + seret di area kosong, atau Ctrl/⌘ + A untuk semua; Esc untuk batal"],
  ["Pilih seluruh alur", "klik dua kali kartu Start, atau tombol “Pilih alur” di panel kanan"],
  ["Salin dan tempel kartu", "pilih kartu, Ctrl/⌘ + C, lalu Ctrl/⌘ + V di kanvas (boleh di workflow lain); sambungan di antara kartu ikut tersalin"],
  ["Duplikat kartu", "pilih kartu, lalu Ctrl/⌘ + D atau tombol Duplikat di panel kanan"],
  ["Pindahkan beberapa kartu", "pilih kartunya, lalu geser salah satunya"],
  ["Hapus kartu", "pilih kartu, lalu tekan Delete"],
  ["Skenario bersama (GitLab / GitHub)", "tombol Repository di toolbar: lihat apakah workflow sama dengan versi resmi, Ambil versi terbaru, atau Ajukan perubahan (Merge Request / Pull Request untuk direview). Lihat perbedaan menandai kartu, sambungan, dan setiap nilai yang berubah; tab Pengajuan untuk mereview pengajuan orang lain. Password tidak pernah dikirim ke repo"],
  ["Pustaka nilai", "tombol Pustaka di toolbar: penjelasan semua variabel bawaan, pembuat nilai, format, dan variabel hasil run, dengan contoh dan tombol salin"],
  ["Cari di kartu", "ketik di kotak cari di atas panel kanan; Enter / Shift + Enter untuk hasil berikutnya / sebelumnya, Esc untuk mengosongkan"],
  ["Hapus sambungan", "klik garisnya, lalu pilih “Hapus garis” (atau tekan Delete)"],
  ["Perkecil panel kiri / kanan", "tombol panel di pojok atas daftar kartu atau panel properti; klik lagi untuk membuka"],
  ["Mode terang / gelap", "tombol ikon matahari / bulan / monitor di toolbar"],
  ["Simpan", "otomatis setiap ada perubahan"],
];

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 font-display text-sm font-semibold first:mt-0">{children}</h3>;
}

/** Panduan lengkap: langkah awal, penjelasan kartu, variabel, status, dan pintasan. */
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Panduan QAnvas" footer={<Button variant="primary" onClick={onClose}>Mengerti</Button>}>
      <div className="min-h-0 overflow-auto pr-1 text-[13px] leading-relaxed">
        <p className="text-muted">
          QAnvas menyusun pengujian sebagai rangkaian kartu: buka halaman web, isi form, ambil data dari file atau database, lalu cek apakah hasilnya sesuai.
        </p>

        <Heading>Mulai cepat</Heading>
        <ol className="space-y-2">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-2.5">
              <span className="grid size-6 flex-none place-items-center rounded-full bg-accent text-xs font-semibold text-white">{i + 1}</span>
              <span><b>{title}.</b> {text}</span>
            </li>
          ))}
        </ol>

        <Heading>Jenis kartu</Heading>
        <ul className="space-y-2">
          {(Object.keys(NODE_METAS) as NodeType[]).map((t) => {
            const m = NODE_METAS[t];
            const Icon = m.icon;
            return (
              <li key={t} className="flex gap-2.5">
                <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: m.color }}><Icon className="size-4" /></span>
                <span><b>{m.title}</b>: {m.help.what}</span>
              </li>
            );
          })}
        </ul>

        <Heading>Variabel: membandingkan data antar sumber</Heading>
        <p>
          Kartu Skenario (“Ambil nilai”), Database (“Simpan hasil ke variabel”), dan Baca File menyimpan nilai ke variabel. Pakai nilainya di kartu mana pun dengan
          menulis <code className="rounded bg-canvas px-1 font-mono">{"{{nama_variabel}}"}</code>, misalnya di kartu Verify:
        </p>
        <pre className="mt-2 overflow-auto rounded-lg bg-canvas p-2.5 font-mono text-xs">{"{{total_ui}}  sama dengan  {{total_file}}"}</pre>
        <p className="mt-2 text-muted">Setelah run, nama variabel muncul sebagai tombol di panel kartu. Klik tombol itu untuk menyisipkannya ke kolom yang sedang aktif.</p>
        <p className="mt-2">
          Hasil query banyak baris bisa dijadikan isi <b>Generate File</b>: simpan ke variabel dengan pilihan “Seluruh tabel”, lalu di Generate File pakai
          jenis kolom “Dari variabel” (atau tombol “Petakan dari variabel…”), atau tulis{" "}
          <code className="rounded bg-canvas px-1 font-mono">{"{{nasabah.no_rekening}}"}</code> di kolom “Teks / pola” untuk mengambil nilai di baris yang sama.
        </p>

        <Heading>Semua isian memakai {"{{ }}"}</Heading>
        <p>Apa pun yang ditulis di dalam <code className="rounded bg-canvas px-1 font-mono">{"{{ }}"}</code> diganti nilainya, di kartu mana pun:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Variabel: <code className="rounded bg-canvas px-1 font-mono">{"{{nama}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{nasabah.nama}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{daftar[0]}}"}</code>.
          </li>
          <li>
            Variabel bawaan: <code className="rounded bg-canvas px-1 font-mono">{"{{hari_ini}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{sekarang}}"}</code>, 
            <code className="rounded bg-canvas px-1 font-mono">{"{{tahun}} {{bulan}} {{hari}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{jam}} {{menit}} {{detik}}"}</code>, 
            <code className="rounded bg-canvas px-1 font-mono">{"{{run_id}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{workflow}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{profil}}"}</code>.
          </li>
          <li>
            Pembuat nilai (ada titik dua): <code className="rounded bg-canvas px-1 font-mono">{"{{acak:13}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{huruf:3}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{urut:4}}"}</code>, 
            <code className="rounded bg-canvas px-1 font-mono">{"{{angka:1-31}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{pilih:A|B}}"}</code>. Nilainya baru di setiap tempat; di Generate File, berbeda di setiap baris.
          </li>
          <li>
            Format setelah <code className="rounded bg-canvas px-1 font-mono">|</code>: <code className="rounded bg-canvas px-1 font-mono">{"{{saldo|desimal:2|pad:14}}"}</code>, <code className="rounded bg-canvas px-1 font-mono">{"{{hari_ini|tanggal:YYYYMMDD}}"}</code>.
          </li>
        </ul>
        <pre className="mt-2 overflow-auto rounded-lg bg-canvas p-2.5 font-mono text-xs">{"TRF_{{tahun}}{{bulan}}{{hari}}_{{acak:4}}.csv\n{{folder_tujuan}}/{{hari_ini|tanggal:YYYY-MM}}\nL00003{{acak:13}}"}</pre>
        <p className="mt-2">
          Di Generate File, <code className="rounded bg-canvas px-1 font-mono">{"{{nasabah.nama}}"}</code> berarti nama di baris yang sama; di kartu lain artinya seluruh daftar nama. Kurung tunggal{" "}
          <code className="rounded bg-canvas px-1 font-mono">{"{ }"}</code> adalah teks biasa, jadi JSON dan SQL tidak ikut terganti.
        </p>

        <Heading>Variabel workflow dan Set Variabel</Heading>
        <p>
          Nilai yang sama untuk semua kartu (folder tujuan, host, kode bank) diatur di tombol <b>Variabel</b> di toolbar. Di sana juga bisa dibuat profil
          lingkungan (misal DEV, SIT, UAT) dengan nilai berbeda per profil; profil yang dipakai dipilih di toolbar sebelum menjalankan. Centang <b>Rahasia</b>{" "}
          untuk password: nilainya tidak dikirim ke browser, tidak ikut Export, dan disamarkan di log.
        </p>
        <p className="mt-2">
          Untuk membuat atau mengubah nilai di tengah alur, pakai kartu <b>Set Variabel</b>. Nomor referensi acak yang harus sama di beberapa kartu dibuat sekali
          di sana, misal <code className="rounded bg-canvas px-1 font-mono">{"L00003{{acak:13}}"}</code>, lalu dipakai dengan <code className="rounded bg-canvas px-1 font-mono">{"{{no_ref}}"}</code>.
        </p>

        <Heading>Warna kartu saat run</Heading>
        <ul className="space-y-1.5">
          {STATUS.map(([cls, label]) => (
            <li key={label} className="flex items-center gap-2"><span className={`h-4 w-7 rounded border-2 bg-panel ${cls}`} />{label}</li>
          ))}
          <li className="flex items-center gap-2"><span className="w-7 text-center text-danger">⚠</span>Isian kartu belum lengkap, run akan berhenti di kartu ini</li>
        </ul>

        <Heading>Pintasan</Heading>
        <table className="w-full text-left">
          <tbody>
            {SHORTCUTS.map(([a, b]) => (
              <tr key={a} className="border-b border-line last:border-0"><td className="py-1 pr-3 font-medium">{a}</td><td className="py-1 text-muted">{b}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
