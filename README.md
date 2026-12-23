# QAnvas

*Draw your tests, run your quality.*

Workflow builder untuk QA automation bergaya n8n. Kartu di-drag ke kanvas, disambungkan, lalu dijalankan.

- **Next.js 16** (App Router) + **React 19** + **TypeScript**: UI dan API dalam satu project
- **Tailwind CSS 4** + komponen ala shadcn/ui, ikon **lucide-react**, state **zustand**
- **Playwright**: menjalankan kartu *Skenario* (XPath), membuat PDF (Generate File, Generate Report)
- **ssh2-sftp-client / basic-ftp**: upload & download file
- **mysql2 / pg / mssql / node:sqlite**: kartu *Database*

> Versi Express.js yang lama ada di branch `express_js`.


### Menjalankan beberapa alur sekaligus

Tiap kartu Start punya tombol ▶ sendiri. Beberapa alur Start bisa **berjalan bersamaan**: tekan ▶ di satu Start, dan tanpa menunggu selesai, tekan ▶ di Start lain. Masing-masing berjalan sebagai run terpisah di server (browser dan variabelnya sendiri).

- Tombol ▶ yang sedang berjalan berputar; tombol Start lain tetap bisa ditekan.
- Toolbar menunjukkan berapa alur sedang berjalan.
- Di panel Log, tiap baris diberi label nama alur-nya, dan ada pilihan untuk menyaring log per alur.
- Menekan ▶ pada alur yang sudah berjalan tidak melakukan apa-apa (tidak menjalankan dua kali alur yang sama).

## Menjalankan

Butuh Node.js 22.13 atau lebih baru.

```bash
npm install          # otomatis mengunduh Chromium untuk Playwright
cp .env.example .env # opsional, semua pengaturan punya nilai bawaan
npm run dev          # mode pengembangan, http://localhost:3000
```

Untuk pemakaian sehari-hari (lebih cepat):

```bash
npm run build
npm start            # atau: npm start -- -p 4000
```

Perintah lain: `npm run lint` (ESLint) dan `npm run typecheck` (TypeScript).

**Kanvas:** seret latar atau scroll untuk menggeser; Ctrl/⌘ + scroll (atau pinch di trackpad) untuk zoom di posisi kursor; tombol − / % / + dan **Paskan** di pojok kanan bawah; Ctrl/⌘ + `+`, `−`, `0` untuk zoom lewat keyboard (25%–200%). Daftar kartu (kiri) dan panel properti (kanan) bisa diperkecil lewat tombol panel di pojok atasnya; saat diperkecil, daftar kartu hanya menampilkan ikon (tetap bisa diseret), dan pilihannya diingat di browser.

**Lipat item:** daftar di dalam kartu (kolom Generate File, query Database, nilai Baca File, kondisi Verify, langkah Skenario, variabel Set Variabel, simpan Hit API / Hit Job) bisa dilipat dengan tombol ▸ di kiri judul item. Item yang terlipat hanya menampilkan ringkasan satu baris, misalnya `noApp ← kolom Nomor Aplikasi`; klik ringkasannya untuk membuka lagi. Tombol **Lipat semua / Buka semua** ada di atas daftar yang berisi lebih dari satu item. Urutan item bisa diubah dengan **menyeret pegangan ⋮⋮** di kiri judul item lalu melepasnya di atas atau di bawah item lain (garis biru menunjukkan posisinya), atau dengan tombol ↑ ↓. Item hanya bisa dipindah di dalam daftarnya sendiri. Status lipat ikut tersimpan di workflow, jadi tetap terlipat saat kartu dibuka lagi, dan tidak memengaruhi run. Pencarian di panel kanan otomatis membuka item terlipat yang berisi hasilnya.

**Cari di kartu:** kotak cari di atas panel kanan mencari di kartu yang sedang dibuka: label, petunjuk, dan isi kolom (nama variabel, query, URL, pilihan dropdown). Teks yang cocok diwarnai kuning, kolom isian yang cocok diberi garis tepi, dan hasil aktif berwarna oranye. Enter / Shift + Enter pindah ke hasil berikutnya / sebelumnya (bagian yang terlipat dibuka otomatis), Esc mengosongkan. Kotak cari kosong lagi setiap kali kartu lain dipilih.

**Pilih banyak kartu:** Shift + klik kartu untuk menambah atau membuang dari pilihan, Shift + seret di area kosong untuk kotak pilihan, **klik dua kali kartu Start** (atau tombol **Pilih alur** di panel kanan) untuk memilih Start beserta semua kartu di bawahnya, dan Ctrl/⌘ + A untuk semua kartu. Esc membatalkan pilihan. Kartu terpilih bisa digeser bersama, dihapus dengan Delete, disalin, atau diduplikat; panel kanan menampilkan daftar kartu terpilih dengan tombol Salin, Duplikat, dan Hapus.

**Salin kartu:** pilih kartu lalu Ctrl/⌘ + C, kemudian Ctrl/⌘ + V untuk menempel di posisi kursor, juga di workflow lain atau tab lain. Susunan kartu dan sambungan di antara kartu yang disalin ikut terbawa; sambungan ke kartu yang tidak dipilih tidak. Ctrl/⌘ + D (atau tombol **Duplikat**) membuat salinan tepat di sebelahnya untuk satu kartu, atau di bawah kelompok aslinya untuk beberapa kartu. Salinan satu kartu diberi nama “… (salinan)”; dalam salinan satu alur hanya kartu Start yang diberi nama “(salinan)”, kartu lain tetap bernama sama. Isian rahasia (password, token, passphrase) tidak pernah dikirim ke browser; server menyalinnya dari kartu asal saat salinan disimpan. Kalau kartu asal sudah dihapus sebelum ditempel, isian rahasia harus diisi ulang.

**Tampilan:** tombol mode di toolbar (ikon matahari / bulan / monitor) memilih **Terang**, **Gelap**, atau **Ikuti sistem** (bawaan). Pilihannya diingat di browser.

**Bantuan di aplikasi:** tombol **Panduan** di toolbar berisi langkah awal, penjelasan setiap kartu, variabel, arti warna kartu, dan pintasan. Pengguna baru juga melihat kotak “Cara mulai” di kanvas. Setiap kartu punya kotak “Cara pakai” di panel kanan. Teks bantuan per kartu ada di `help` pada `src/components/nodes/<kartu>/meta.ts`.

QAnvas **tidak cocok di-deploy ke Vercel / serverless**, karena run Playwright butuh browser sungguhan dan bisa berjalan lama. Jalankan di laptop atau server sendiri dengan `next start`.

## Struktur project

```
src/
├── app/                              ← routing Next.js
│   ├── page.tsx                        buka workflow terakhir (atau buat contoh)
│   ├── workflows/[id]/page.tsx         halaman editor
│   ├── runs/[runId]/[file]/route.ts    file hasil run (screenshot, CSV, PDF, …)
│   └── api/                            route handler pengganti Express
│       ├── workflows/                  daftar, buat, simpan, hapus, jalankan
│       ├── runs/[id]/events/           stream log (Server-Sent Events)
│       ├── uploads/                    file dari kartu Upload
│       ├── generate/preview/           pratinjau data Generate File
│       ├── db/test/                    tes koneksi Database
│       └── repo/                       repo bersama GitLab / GitHub: config, test, status, local, diff, pull, submit, proposals
├── components/
│   ├── ui/                           ← komponen dasar: Button, Input, Select, Field, Segmented, ItemCard, Dialog, …
│   ├── editor/                       ← EditorApp (tata letak), Toolbar, dialog Import
│   ├── canvas/                       ← Canvas (geser, drop, kabel), NodeCard, Wires, Palette
│   ├── panels/                       ← PropertyPanel, LogPanel, VariableHint (chip {{variabel}})
│   └── nodes/                        ← satu folder per kartu
│       ├── <kartu>/meta.ts             judul, ikon, warna, nilai awal, ringkasan
│       ├── <kartu>/Form.tsx            isian di panel properti (+ komponen kecil pendukungnya)
│       ├── shared/                     ServerFields, DestinationFields, NameField, listEditor
│       ├── metas.ts                    daftar info semua kartu (urutan = urutan palet)
│       └── registry.ts                 info + form semua kartu
├── hooks/                            ← useAutosave, useRun (SSE)
├── stores/editor.ts                  ← state editor (zustand)
├── lib/                              ← api.ts (klien API), utils.ts (cn, move), samples.ts
├── shared/                           ← dipakai UI DAN server
│   ├── types.ts                        tipe workflow & data tiap kartu
│   ├── constants.ts                    label & pilihan semua kartu
│   ├── validate.ts                     aturan validasi (satu sumber: tanda ⚠ di UI + cek sebelum run)
│   ├── sql.ts                          deteksi query "hanya baca"
│   └── repo-content.ts                 isi file skenario di repo (tanpa rahasia) + daftar perubahan
└── server/                           ← hanya berjalan di server
    ├── store.js                        simpan workflow (file JSON di data/)
    ├── http.ts                         bantuan route handler
    ├── repo/                           gitlab.js, github.js (antarmuka sama), sync.js (status, ambil, ajukan)
    └── engine/                         mesin run
        ├── runner.js                   urutkan kartu, eksekusi, kirim event
        ├── vars.js                     variabel {{...}}, pembaca angka
        ├── datagen.js                  pembuat data Generate File
        ├── db.js                       koneksi database + cek hasil
        └── nodes/                      upload, download, generate, database, scenario, readfile, verify

data/                                 ← dibuat otomatis, sudah di .gitignore
├── workflows/<id>.json
├── repo.json                           pengaturan + token GitLab / GitHub (panel Repository)
├── uploads/
└── runs/<runId>/                       run.json + screenshot + file hasil
```

## Cara kerja

1. Editor (client) memuat workflow dari halaman server, lalu menyimpannya otomatis lewat `PUT /api/workflows/:id` setiap ada perubahan.
2. Tombol **▶ di kartu Start** menyimpan dulu, lalu memanggil `POST /api/workflows/:id/run` dengan body `{ "startId": "<id kartu Start>" }`.
3. `server/engine/runner.js` mulai dari kartu Start itu, mengikuti sambungan, dan mengurutkan kartu secara topologis. Kartu yang tidak tersambung ke Start itu tidak ikut dijalankan. Tanpa `startId`, semua kartu Start dijalankan bersama.
4. Setiap kartu divalidasi dengan `shared/validate.ts` (aturan yang sama dengan tanda ⚠ di UI), lalu dieksekusi.
5. Log, status kartu, dan variabel dikirim langsung ke editor lewat SSE (`GET /api/runs/:id/events`).

## Menambah jenis kartu baru

1. **Data:** tambahkan tipe datanya di `src/shared/types.ts` (`NodeType` dan `NodeDataMap`), lalu aturan validasinya di `src/shared/validate.ts`.
2. **Mesin:** buat `src/server/engine/nodes/<kartu>.js` berbentuk `export default async (node, ctx, shared) => { … }`. Pakai `ctx.log(level, pesan)` untuk log, `ctx.setVar(nama, nilai)` untuk variabel, dan lempar `Error` kalau gagal. Daftarkan di `handlers` pada `runner.js`.
3. **UI:** buat folder `src/components/nodes/<kartu>/` berisi `meta.ts` dan `Form.tsx`, lalu daftarkan di `metas.ts` dan `registry.ts`.

## Variabel

Kartu bisa menyimpan nilai ke **variabel**, lalu nilai itu dipakai di kartu mana pun dengan `{{nama}}`: di URL, XPath, SQL, nilai yang diketik, nilai harapan, dan kolom lainnya. Dengan begitu, data dari sumber yang berbeda (UI, file, database) bisa dibandingkan di kartu **Verify**.

| Pembuat variabel | Caranya |
|---|---|
| Skenario | aksi **Ambil nilai**, **Ambil gaya tulisan**, **Ambil tabel**, dan **Klik & download** (opsional: nama file) |
| Database | kolom **Simpan hasil ke variabel** di setiap query |
| Baca File | setiap baris **Ambil nilai** |
| Hit API | daftar **Simpan nilai** (nilai JSON, status, header, isi, waktu respons) |
| Hit Job | daftar **Simpan nilai** (output, bagian output lewat regex, exit code, stderr) |

- Jenis nilai: teks, angka, ya/tidak, daftar, tabel, dan gaya tulisan.
- Bagian di dalam nilai bisa diambil dengan titik: `{{gaya_err.color}}`, `{{daftar_inv[0]}}`, `{{tabel_ui.length}}`.
- Dari variabel **tabel** (misal hasil Database "Seluruh tabel"), `{{nasabah.nama}}` adalah daftar semua nilai kolom `nama`, dan `{{nasabah.nama[0]}}` nilai di baris pertama. Di Generate File, `{{nasabah.nama}}` justru berarti nama di **baris yang sama** (lihat *Generate File*).
- Di Skenario dan Database, variabel disisipkan per langkah atau per query, jadi nilai yang baru diambil bisa langsung dipakai di langkah berikutnya dalam kartu yang sama.
- Kalau variabel belum ada, kartu gagal dengan pesan yang menyebutkan daftar variabel yang tersedia.
- Tab **Variabel** di bawah log menampilkan semua nilai dari run terakhir. Di panel kartu, klik chip `{{nama}}` untuk menyisipkannya ke kolom yang sedang aktif.
- **Hati-hati dengan SQL:** nilai variabel disisipkan apa adanya. Untuk teks, beri tanda kutip, misalnya `WHERE email = '{{email}}'`.

### Satu sintaks: {{ }}

Semua yang ditulis di dalam `{{ }}` diganti nilainya, di kartu mana pun. Kurung tunggal `{ }` adalah teks biasa, jadi JSON di body Hit API atau SQL tidak ikut terganti.

| Ditulis | Artinya |
|---|---|
| `{{nama}}`, `{{gaya.color}}`, `{{daftar[0]}}` | nilai variabel |
| `{{hari_ini}}`, `{{tahun}}`, `{{jam}}`, … | variabel bawaan (tabel di bawah) |
| `{{acak:13}}`, `{{huruf:3}}`, `{{urut:4}}`, `{{angka:1-31}}`, `{{pilih:A\|B}}` | **pembuat nilai** (ada titik dua): nilai baru di setiap tempat; di Generate File, berbeda di setiap baris |
| `{{saldo\|desimal:2\|pad:14}}` | dengan format (pustaka format di bagian Generate File) |

Nama pembuat nilai (`acak`, `huruf`, `kecil`, `alnum`, `hex`, `urut`, `angka`, `pilih`) tidak boleh dipakai sebagai nama variabel. Nilai acak yang harus sama di beberapa kartu dibuat sekali di kartu **Set Variabel**, lalu dipakai dengan `{{nama}}`.

Workflow lama yang masih memakai kurung tunggal di kolom Pola (`{acak:13}`) diubah otomatis ke `{{acak:13}}` saat dibuka atau di-import.

**Pustaka nilai:** tombol **Pustaka** di toolbar (atau tautan *Lihat penjelasan semua nilai* di panel kanan) membuka penjelasan lengkap semua yang bisa dipakai di dalam `{{ }}`: variabel bawaan beserta nilainya hari ini, pembuat nilai, rujukan (`{{tabel.kolom}}`, `{{daftar[0]}}`, …), 32 format dengan contoh hasilnya, data acak realistis, variabel workflow (nilai rahasia disamarkan), dan variabel dari run terakhir beserta nilainya. Bisa dicari, dan setiap nilai punya tombol salin.

Nama kolom berspasi atau bertanda hubung (judul kolom file, misal `Nomor Aplikasi`, `no-rek`) bisa dipakai langsung: `{{pengajuan.Nomor Aplikasi}}`.

### Variabel bawaan dan format

Selalu tersedia tanpa dibuat (semua diambil saat run dimulai, jadi sama di semua kartu):

| Variabel | Isi | Contoh |
|---|---|---|
| `{{hari_ini}}` | tanggal hari ini (YYYY-MM-DD) | 2026-12-14 |
| `{{sekarang}}` | tanggal dan jam | 2026-12-14 21:05:09 |
| `{{tahun}}` `{{bulan}}` `{{hari}}` | tahun, bulan, tanggal (bulan dan tanggal 2 digit) | 2026, 12, 14 |
| `{{jam}}` `{{menit}}` `{{detik}}` | jam (00–23), menit, detik, masing-masing 2 digit | 21, 05, 09 |
| `{{run_id}}` | ID run (unik) | ba391ef66c6f3998 |
| `{{workflow}}` | nama workflow | Uji saldo nasabah |
| `{{profil}}` | profil lingkungan yang dipakai | UAT |

Tanggal relatif dari hari ini dibuat dengan format geser, boleh digabung dan diikuti format tanggal (hasilnya YYYY-MM-DD, atau dengan jam kalau nilainya punya jam seperti `{{sekarang}}`):

```
{{hari_ini|tambahhari:-1}}                    kemarin
{{hari_ini|tambahminggu:1}}                   seminggu lagi
{{hari_ini|tambahbulan:-3|tanggal:DDMMYYYY}}  tiga bulan lalu, format 16092026
{{hari_ini|tambahtahun:-17}}                  tanggal lahir untuk umur 17 tahun
{{hari_ini|tambahtahun:1|tambahbulan:2}}      1 tahun 2 bulan lagi
```

Di Generate File, `{{tahun}}` sampai `{{detik}}` didahulukan dari kolom yang kebetulan bernama sama, misal `TRX{{tahun}}{{bulan}}{{hari}}{{jam}}{{menit}}{{detik}}{{urut:4}}`.

Format dari pustaka format bisa ditulis langsung di dalam `{{ }}`, di kolom mana pun:

```
TRF_{{tahun}}{{bulan}}{{hari}}_{{jam}}{{menit}}{{detik}}.csv
{{folder_tujuan}}/{{hari_ini|tanggal:YYYY-MM}}
{{saldo|desimal:2|pad:14}}
```

### Variabel workflow dan profil lingkungan

Tombol **Variabel** di toolbar membuka daftar variabel yang berlaku untuk semua kartu sejak awal run (tanpa perlu disambung), misalnya `folder_tujuan`, `host_sftp`, atau `kode_bank`.

- Nilai boleh memakai variabel bawaan dan variabel di atasnya, misal `{{folder_dasar}}/{{hari_ini|tanggal:YYYYMMDD}}`.
- **Profil lingkungan** (misal DEV, SIT, UAT): setiap variabel bisa punya nilai berbeda per profil. Kolom profil yang kosong memakai nilai bawaan. Profil yang dipakai dipilih di toolbar sebelum menjalankan, dan tersedia sebagai `{{profil}}`.
- **Rahasia**: nilai tidak dikirim ke browser (yang terlihat `********`), tidak ikut Export, dan disamarkan `••••••` di log dan tab Variabel.
- Variabel workflow tersimpan di file workflow dan ikut Export/Import (kecuali nilai rahasia).

### Kartu Set Variabel

Membuat atau mengubah variabel di tengah alur. Setiap baris berisi nama variabel dan nilainya:

- **Nilai**: teks dengan `{{ }}`, misal `L00003{{acak:13}}`, `L{{kode_bank}}{{acak:13}}`, atau `TRF_{{hari_ini|tanggal:YYYYMMDD}}`. Pembuat nilai dibuat sekali di sini, jadi nilainya sama di semua kartu sesudahnya.
- Kalau isinya hanya satu `{{variabel}}`, nilai aslinya dipakai (daftar/tabel tetap utuh).
- Tombol **Format** untuk mengubah hasilnya, misal `desimal:2` lalu `pad:14` → `00000007500000`.
- Nama yang sama menimpa nilai sebelumnya, termasuk variabel workflow. Nama variabel bawaan tidak boleh dipakai.

## Kartu

### Start

Titik awal run. Tekan **▶** di kartu Start untuk menyimpan lalu menjalankan semua kartu yang tersambung ke Start itu (langsung atau lewat kartu lain). Selama run berjalan, tombolnya berputar dan toolbar menampilkan *Berjalan dari …*.

Satu workflow boleh punya beberapa kartu Start, misalnya *Start login* dan *Start transfer*, masing-masing dengan alurnya sendiri. Yang dijalankan hanya alur milik Start yang ditekan, termasuk kartu Generate Report yang tersambung ke alur itu. Kartu yang tersambung ke dua Start ikut jalan dari keduanya. Variabel workflow dan profil di toolbar berlaku untuk semua Start.

### Upload File

| Field | Keterangan |
|---|---|
| Sumber | **Komputer**: file diunggah dulu ke server QAnvas (`data/uploads`). **URL**: file diunduh saat run. **Kartu sebelumnya**: file terakhir hasil kartu Download File atau Generate File di run yang sama. |
| Protokol | `sftp` (port 22), `ftp` / `ftps` (port 21), atau `http`. Untuk `http`, isi *URL endpoint*; file dikirim sebagai multipart field `file` dengan Basic Auth. |
| Host, Port, Username, Password | Kredensial server tujuan |
| Folder tujuan | Dibuat otomatis kalau belum ada (SFTP/FTP) |

### Download File

| Field | Keterangan |
|---|---|
| Protokol | `sftp`, `ftp`, `ftps`, atau `http`. Untuk `http`, isi *URL file*; username dan password opsional (Basic Auth). |
| Host, Port, Path file di server, Username, Password | Lokasi file di server sumber |
| Simpan ke | **Hasil run**: `data/runs/<runId>/`, link unduhnya muncul di log. **Folder lokal**: folder di komputer yang menjalankan QAnvas. |

File hasil download bisa langsung dikirim ke server lain dengan kartu Upload File (sumber: *Kartu sebelumnya*).

### Generate File

Membuat file **CSV**, **XLSX**, atau **PDF**. Hasilnya bisa langsung dikirim lewat kartu Upload File (sumber: *Kartu sebelumnya*).

**Isi data, mode "Atur kolom":** tentukan jumlah baris, lalu tambahkan kolom. Setiap kolom punya jenis isi:

| Jenis | Pengaturan | Contoh hasil |
|---|---|---|
| Teks / pola | teks, boleh dengan `{{ }}` | `Aktif`, `INV-{{urut}}-{{acak:4}}` → `INV-1-3542` |
| Urutan | mulai dari, langkah | `1001, 1002, 1003` |
| Data acak realistis | nama, email, telepon, alamat, kota, perusahaan, username, UUID, kata, kalimat | `Sadina Azzahra` |
| Angka acak | min, max, desimal | `309808` |
| Tanggal acak | dari, sampai, format | `21/02/2026` |
| Pilih dari daftar | `Jakarta, Bandung, Surabaya` | `Bandung` |
| Dari variabel | variabel daftar/tabel + kolom yang diambil | baris ke-1 data variabel, baris ke-2, … |

**Ambil kolom dari file:** tombol di bawah daftar kolom. Pilih atau tarik contoh file (CSV, TSV, TXT berpemisah, atau XLSX; maksimal 20 MB), lalu kolom dibuatkan sesuai file itu. File tidak disimpan; hanya nama kolom dan contoh nilainya yang dibaca.

- **Tebak dari contoh data** (bawaan) memilih jenis isi tiap kolom dari contoh nilainya: nomor 1, 2, 3 → *Urutan*; `APP0001`, `TRX-0101` → `APP{{urut:4}}`; nomor rekening/NIK berawalan nol atau panjang tetap → awalan + `{{acak:N}}`; angka → *Angka acak* dengan rentang dari file (koma desimal tetap koma); tanggal (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, MM/DD/YYYY, YYYYMMDD, DDMMYYYY) → *Tanggal acak* dengan rentang dan format dari file; sedikit nilai yang berulang (L/P, AKTIF/TUTUP) → *Pilih dari daftar*; email → email acak; kolom bernama nama/telepon/alamat/kota → data acak realistis; teks lain → `{{pilih:…}}` dari contoh nilainya.
- **Nama kolom saja** membuat kolom *Teks / pola* kosong.
- Centang kolom yang dipakai, pilih sheet untuk XLSX, dan atur apakah baris pertama berisi nama kolom.
- *Ganti kolom yang sudah ada* (bawaan aktif) atau tambahkan di belakangnya.
- *Samakan pengaturan file* (bawaan aktif): format CSV/XLSX, pemisah, nama file, sheet, baris judul, dan jumlah baris (maksimal 10.000) mengikuti file contoh.

Tebakan bisa salah; jenis isi tiap kolom tetap bisa diubah setelah kolom dibuat.

Nama kolom boleh sama (misal dua kolom `NAMA`). Semua kolom tetap ditulis ke file. Kalau kolom itu diambil berdasarkan nama, yang dipakai adalah kolom **terakhir**: di `{{NAMA}}` pada Teks / pola, di Baca File (*Ambil kolom*), dan di `{{tabel.NAMA}}`. Aturan yang sama berlaku untuk hasil query yang punya nama kolom kembar.

Isi `{{ }}` di kolom **Teks / pola** dibaca per baris:

| Ditulis | Hasil | Contoh |
|---|---|---|
| `{{acak:N}}` | N digit angka acak (`{{acak}}` = 6 digit) | `{{acak:4}}` → `0471` |
| `{{huruf:N}}` | N huruf besar acak | `{{huruf:3}}` → `QKD` |
| `{{kecil:N}}` | N huruf kecil acak | `{{kecil:3}}` → `mxa` |
| `{{alnum:N}}` | N huruf besar + angka acak | `{{alnum:6}}` → `7KQ2ZD` |
| `{{hex:N}}` | N karakter heksadesimal | `{{hex:8}}` → `9f3a0c1e` |
| `{{urut}}` / `{{urut:N}}` | nomor urut baris (diisi nol sampai N digit) | `{{urut:5}}` → `00001` |
| `{{angka:min-max}}` | angka acak dalam rentang | `{{angka:1-31}}` → `17` |
| `{{pilih:A\|B\|C}}` | salah satu pilihan | `{{pilih:L\|P}}` → `P` |
| `{{tahun}}` `{{bulan}}` `{{hari}}` | tanggal hari ini | `2026`, `12`, `07` |
| `{{jam}}` `{{menit}}` `{{detik}}` | waktu sekarang (jam 00–23, masing-masing 2 digit) | `21`, `05`, `09` |
| `{{nama kolom}}` | nilai kolom sebelumnya di baris yang sama | `Pelanggan {{nama}} ({{id}})` |
| `{{variabel.kolom}}` | nilai kolom dari variabel daftar/tabel di baris yang sama | `{{nasabah.cabang}}-{{nasabah.no_rekening}}` → `JKT-1234567890` |
| `{{variabel}}` | nilai variabel biasa, sama di setiap baris | `{{kode_bank}}` → `014` |

Contoh: `L00003{{acak:13}}` → `L000038264019375521`, `L{{urut:5}}{{alnum:13}}` → `L00001K7Q2ZD9M0X4PA`, `INV-{{tahun}}{{bulan}}-{{urut:4}}` → `INV-202612-0001`. N maksimal 100. Isi yang salah tulis langsung ditandai ⚠ di kartu. Kalau nama kolom sama dengan nama variabel, kolom file yang dipakai.

**Data dari kartu sebelumnya (misalnya hasil query Database):**

1. Di kartu Database, isi *Simpan hasil ke variabel* (misal `nasabah`) dengan pilihan **Seluruh tabel**. Pilihan *Satu kolom (daftar)* juga bisa.
2. Di Generate File, tambahkan kolom berjenis **Dari variabel**, lalu pilih variabel dan kolom yang diambil. Kolom yang tidak dipilih tidak masuk ke file, dan nama serta urutan kolom file bebas. Nama kolom tidak membedakan huruf besar/kecil.
3. Atau tekan **Petakan dari variabel…**, centang kolom yang dibutuhkan, dan kolomnya dibuatkan sekaligus. Daftar variabel dan kolomnya diambil dari run terakhir, jadi jalankan workflow sekali dulu.
4. Untuk menggabungkan beberapa kolom atau menambah teks/data acak, pakai jenis **Teks / pola** dengan `{{variabel.kolom}}`.

Baris ke-1 file diisi baris ke-1 data variabel, baris ke-2 diisi baris ke-2, dan seterusnya. **Jumlah baris** bisa *Angka tetap* atau *Ikuti data variabel* (jumlah baris file = jumlah data saat run). Kalau datanya kurang dari jumlah baris file, pilih **Kosongkan sisanya**, **Ulang dari baris pertama**, atau **Gagalkan kartu**. Jumlah data dan peringatan "data kurang" ditulis di log. Variabel yang berisi satu nilai saja tidak bisa dipakai di sini; untuk nilai yang sama di semua baris, tulis `{{nama}}` di kolom *Teks / pola*.

**Format nilai** (misalnya nominal untuk file bank: `75000` → `00000007500000`). Ada dua cara, dengan hasil yang sama:

1. **Jendela Format**: di bawah setiap kolom (kecuali Tanggal acak) ada baris *Format nilai*. Klik **+ Tambah format** (atau ringkasannya, misal `|desimal:2|pad:14`) untuk membuka jendela:
   - **kiri**: katalog format berkelompok (bisa dicari); klik untuk menambah langkah,
   - **kanan atas**: langkah format, dijalankan berurutan dari atas; argumen diisi di setiap langkah, urutan bisa diubah (↑ ↓), langkah bisa dihapus (×),
   - **kanan bawah**: contoh sebelum → sesudah untuk beberapa nilai sekaligus (dari data run terakhir, boleh diubah).
   Tombol × di samping ringkasan menghapus format.
2. **Format di dalam `{{ }}`**, ditulis setelah tanda `|`, boleh berantai, misal `{{nasabah.saldo|desimal:2|pad:14}}`. Cara ini berlaku di semua kartu. Daftar lengkapnya ada di bagian *Format* di bawah isian Teks / pola (klik untuk menyisipkan).

Daftar format (nama yang sama dipakai di jendela Format dan di dalam `{{ }}`; `[...]` = boleh dikosongkan):

**Angka**

| Format | Arti | Contoh |
|---|---|---|
| `\|desimal:2` | dikali 10^N lalu tanpa koma (nominal file bank) | `75000 \|desimal:2` → `7500000` |
| `\|bulat[:0]` | bulatkan ke N angka di belakang koma (N kosong = bilangan bulat) | `1250.567 \|bulat:2` → `1250.57` |
| `\|ribuan[:id]` | id = 75.000 (bawaan), en = 75,000 | `1250000.5 \|ribuan` → `1.250.000,5` |
| `\|rupiah` | format mata uang Rupiah tanpa sen | `75000 \|rupiah` → `Rp 75.000` |
| `\|persen[:2]` | 0.125 → 12,5% (N = desimal maksimal, bawaan 2) | `0.125 \|persen` → `12,5%` |
| `\|kali:100` | nilai dikali X | `750 \|kali:100` → `75000` |
| `\|bagi:100` | nilai dibagi X, misal sen → rupiah | `7500000 \|bagi:100` → `75000` |
| `\|tambah:1000` | nilai ditambah X (boleh negatif) | `75000 \|tambah:2500` → `77500` |
| `\|mutlak` | nilai mutlak (hapus tanda minus) | `-75000 \|mutlak` → `75000` |
| `\|terbilang` | angka ditulis dengan kata (bagian bulat) | `75000 \|terbilang` → `tujuh puluh lima ribu` |

**Teks**

| Format | Arti | Contoh |
|---|---|---|
| `\|besar` | semua huruf besar | `Budi Santoso \|besar` → `BUDI SANTOSO` |
| `\|kecil` | semua huruf kecil | `Budi Santoso \|kecil` → `budi santoso` |
| `\|judul` | huruf pertama setiap kata besar | `BUDI santoso \|judul` → `Budi Santoso` |
| `\|kalimat` | hanya huruf pertama yang besar | `TRANSFER BERHASIL \|kalimat` → `Transfer berhasil` |
| `\|rapikan` | hapus spasi di awal/akhir dan spasi ganda | `  Budi   Santoso  \|rapikan` → `Budi Santoso` |
| `\|tanpaspasi` | semua spasi dihapus | `1234 5678 90 \|tanpaspasi` → `1234567890` |
| `\|angkasaja` | buang semua selain angka 0–9 | `REK-123.456 \|angkasaja` → `123456` |
| `\|hurufsaja` | buang semua selain huruf dan spasi | `Budi123! \|hurufsaja` → `Budi` |
| `\|ganti:-=/` | ganti semua A menjadi B, tulis A=B (B boleh kosong) | `2026-01-05 \|ganti:-=/` → `2026/01/05` |
| `\|awalan:ID-` | teks X di depan nilai | `123 \|awalan:ID-` → `ID-123` |
| `\|akhiran:.00` | teks X di belakang nilai | `75000 \|akhiran:.00` → `75000.00` |
| `\|sensor:4` | ganti dengan * kecuali N karakter terakhir | `1234567890 \|sensor:4` → `******7890` |

**Panjang & perataan**

| Format | Arti | Contoh |
|---|---|---|
| `\|pad:14` | isi nol di kiri sampai N karakter (minus tetap di depan); lebih panjang = gagal | `75000 \|pad:10` → `0000075000` |
| `\|kanan:30` | isi spasi di kanan sampai N karakter; lebih panjang = gagal | `Budi \|kanan:6` → `Budi␣␣` |
| `\|kiri:10` | isi spasi di kiri sampai N karakter; lebih panjang = gagal | `Budi \|kiri:6` → `␣␣Budi` |
| `\|potong:10` | sisanya dibuang (taruh sebelum panjang tetap agar tidak gagal) | `Budi Santoso \|potong:4` → `Budi` |
| `\|akhir:4` | misal 4 digit terakhir nomor rekening | `1234567890 \|akhir:4` → `7890` |

**Tanggal & waktu**

| Format | Arti | Contoh |
|---|---|---|
| `\|tanggal:DDMMYYYY` | YYYY YY · MMMM (Januari) MMM MM M · DDDD (Senin) DDD DD D · HH mm ss | `2026-01-05 \|tanggal:DD MMMM YYYY` → `05 Januari 2026` |
| `\|tambahhari:1` | tambah N hari (negatif = mundur) | `2026-01-31 \|tambahhari:1` → `2026-02-01` |
| `\|tambahminggu:1` | tambah N minggu = N × 7 hari (negatif = mundur) | `2026-12-16 \|tambahminggu:-2` → `2026-12-02` |
| `\|tambahbulan:1` | tambah N bulan (negatif = mundur); tanggal 29–31 jadi akhir bulan kalau bulan tujuannya lebih pendek | `2026-01-31 \|tambahbulan:1` → `2026-02-28` |
| `\|tambahtahun:1` | tambah N tahun (negatif = mundur); 29 Februari jadi 28 Februari di tahun biasa | `2024-02-29 \|tambahtahun:1` → `2025-02-28` |

**Kode**

| Format | Arti | Contoh |
|---|---|---|
| `\|base64` | ubah teks ke Base64 | `qa:rahasia \|base64` → `cWE6cmFoYXNpYQ==` |
| `\|url` | encode untuk dipakai di URL / query | `Budi & Sari \|url` → `Budi%20%26%20Sari` |

**Nilai kosong**

| Format | Arti | Contoh |
|---|---|---|
| `\|kosong:-` | nilai kosong diganti X (filter lain hanya berlaku untuk nilai yang ada isinya) | `(kosong) \|kosong:-` → `-` |

Jendela Format yang sama juga ada di kartu **Baca File** (format nilai yang diambil sebelum disimpan ke variabel; untuk daftar, setiap item) dan **Verify** (*Format kiri* / *Format kanan*: nilai diformat dulu baru dibandingkan, misalnya `{{nominal_file}}` sama dengan `{{nasabah.saldo}}` + format `|desimal:2|pad:14`).

Format berlaku untuk semua isi `{{ }}`, termasuk `{{nama kolom}}` dan pembuat nilai (misal `{{acak:3|pad:6}}`). Nilai kosong tidak diformat. Kalau nilai bukan angka/tanggal atau lebih panjang dari panjang tetap, kartu berhenti dengan pesan yang menyebut kolom dan barisnya. Di CSV, spasi pengisi tidak diberi tanda kutip, jadi kolom berlebar tetap tetap utuh.

Selain hasil Database, jenis ini juga menerima tabel dari Skenario (*Ambil tabel*), daftar biasa, dan daftar objek JSON (misalnya dari Hit API), dengan nama properti sebagai nama kolom.

- **Seed:** dengan seed yang sama, datanya selalu sama di setiap run. Kalau dikosongkan, seed dipilih acak dan nilainya ditulis di log, sehingga run yang gagal bisa diulang dengan data yang persis sama.
- **Negatif %:** persentase baris yang salah satu nilainya diganti data rusak (kosong, spasi, `-999`, teks 300 karakter, `<script>`, emoji, `NULL`, tanggal `9999-99-99`, dan lain-lain), untuk menguji validasi import. Nomor barisnya ditulis di log. Mengubah persentase ini tidak mengubah isi data lainnya.
- **Pratinjau data:** menampilkan 8 baris pertama sebelum run. Baris merah adalah data negatif. Kolom dari variabel memakai data run terakhir; kalau belum pernah dijalankan, tampil sebagai `‹nasabah.nama #1›`.

**Isi data, mode "Isi manual":** tempel tabel langsung dari Excel atau tulis CSV. Baris pertama adalah nama kolom.

**Opsi format:** CSV (pemisah koma, titik koma, pipe `|`, atau tab; BOM UTF-8 opsional), XLSX (nama sheet; header tebal dan dibekukan), PDF (judul; otomatis landscape kalau lebih dari 6 kolom).

### Database

Untuk mencoba di Mac, folder [`test-db/`](test-db/README.md) berisi skrip pemasangan PostgreSQL dan MySQL lewat Homebrew, data contoh, dan workflow siap Import.

Menjalankan query berurutan ke **MySQL / MariaDB**, **PostgreSQL**, **SQL Server**, atau **SQLite**. Kartu ini cocok untuk menyiapkan data uji, membersihkannya, atau memastikan data di database sudah benar setelah skenario dijalankan.

- **Koneksi:** host, port, nama database, username, password, dan SSL. Untuk SQLite cukup path file. Tombol **Tes koneksi** langsung menampilkan versi server, atau pesan error yang jelas kalau gagal.
- **Hanya baca (aktif secara bawaan):** query selain SELECT/WITH/SHOW/EXPLAIN/PRAGMA ditolak sebelum dijalankan. Selain itu, sesi database juga dikunci: MySQL dan PostgreSQL memakai `READ ONLY`, SQLite dibuka read-only, dan SQL Server menjalankan setiap query dalam transaksi yang selalu di-rollback. Jadi query yang lolos dari pengecekan QAnvas tetap ditolak oleh database-nya. Matikan opsi ini hanya untuk database uji.
- **Cek hasil per query:**

| Cek | Contoh |
|---|---|
| Jumlah baris = / ≥ / ≤ | `SELECT * FROM users WHERE role='admin'` → ≥ 1 |
| Hasil kosong / tidak kosong | `SELECT * FROM log WHERE level='ERROR'` → kosong |
| Nilai = / mengandung (baris 1) | `SELECT COUNT(*) AS total FROM orders` → kolom `total` = `500` |
| Baris terpengaruh = | `DELETE FROM users WHERE email LIKE 'qa-%'` → = 3 |

  Kalau cek gagal, run berhenti dengan pesan seperti *nilai total = "498", seharusnya "500"*.
- **Simpan hasil SELECT terakhir** sebagai CSV atau XLSX. File ini bisa langsung dikirim kartu Upload File (sumber: *Kartu sebelumnya*).
- Log menampilkan jumlah baris dan 3 baris pertama dari setiap SELECT.

### Baca File

Mengambil nilai dari **file terakhir** (hasil Download, Generate, Database, atau Skenario "Klik & download") atau dari **path file**, lalu menyimpannya ke variabel.

| Cara ambil | Untuk | Contoh |
|---|---|---|
| Jumlah baris | semua | baris data (CSV/XLSX) atau baris teks |
| Nilai sel | CSV, XLSX | baris `2` (atau `terakhir`), kolom `nama` / `C` / `3` |
| Cari baris lalu ambil kolom | CSV, XLSX | baris dengan `invoice` = `{{no_invoice}}`, ambil `status` |
| Hitung kolom | CSV, XLSX | SUM, rata-rata, MIN, MAX, jumlah terisi, jumlah unik |
| Satu kolom / seluruh tabel | CSV, XLSX | jadi daftar atau tabel |
| Teks setelah label | PDF, teks, semua | setelah `Total:` → `Rp 1.425.500` |
| Pola (regex) | PDF, teks, semua | `Invoice (INV-\d+)`: yang diambil grup pertama |
| Mengandung teks | semua | ya/tidak |
| Path JSON | JSON | `data.items[0].total` |
| Seluruh isi teks, nama file, ukuran | semua | |

Pemisah CSV (koma, titik koma, pipe `|`, atau tab) dideteksi otomatis dari baris pertama.

### Verify

Daftar kondisi berbentuk **kiri – operator – kanan**. Kiri dan kanan bisa berupa `{{variabel}}`, nilai tetap, atau campuran keduanya.

| Kelompok | Operator |
|---|---|
| Teks | sama dengan, tidak sama, mengandung, tidak mengandung, diawali, diakhiri, cocok pola (regex) |
| Angka | >, ≥, <, ≤, di antara (`10..20`) |
| Keberadaan | kosong, tidak kosong, ada di daftar (`A, B, C` atau `{{daftar}}`), tidak ada di daftar. Kalau sisi kiri juga daftar, *ada di daftar* berarti **semua** item kiri ada di kanan, dan *tidak ada di daftar* berarti **tidak satu pun** ada; item yang tidak cocok ditulis di log. Contoh: kiri `{{nama_di_file}}`, kanan `{{nasabah.nama}}`. |
| Format | email, angka, tanggal (dengan format, misal `DD/MM/YYYY`), UUID, panjang = |
| Gaya tulisan | warna = (`merah`, `hijau`, `biru`, … atau `#d92d4a`), tebal, miring, dicoret, bergaris bawah |
| Daftar / tabel | jumlah item =, semua unik, terurut naik, terurut turun |

**Opsi pembanding** per kondisi:
- abaikan huruf besar/kecil
- rapikan spasi (aktif secara bawaan)
- **ambil angka saja** (`Rp 1.425.500` → `1425500`)
- format angka: otomatis, Indonesia `1.234,56`, atau internasional `1,234.56`
- toleransi ± untuk pembulatan

Angka seperti `12.500` tanpa "Rp" itu ambigu. Pilih format **Indonesia** kalau maksudnya dua belas ribu lima ratus.

- **Gabungan:** *Semua harus lolos* (AND) atau *Salah satu cukup* (OR).
- **Kalau gagal:** *Hentikan run*, atau *Catat lalu lanjut*. Dengan pilihan kedua, kartu ditandai merah tapi kartu berikutnya tetap jalan, dan di akhir run muncul ringkasan semua verifikasi yang gagal. Status run tetap "gagal".

Log setiap kondisi menunjukkan nilai sebenarnya, misalnya `✕ {{total_ui}} sama dengan {{total_file}} → 1425500 vs 1420500`.

**Contoh, membandingkan UI dengan file export:**
1. Skenario: Ambil nilai `//span[@id='grand-total']` → `total_ui`; Klik & download `//button[.='Export']`
2. Baca File: SUM kolom `nominal` → `total_file`
3. Verify: `{{total_ui}}` sama dengan `{{total_file}}` (ambil angka saja)

### Hit API

Mengirim request HTTP lalu menyimpan bagian respons ke variabel. Pengecekan hasilnya dilakukan di kartu Verify.

- **Request:** method (GET, POST, PUT, PATCH, DELETE, HEAD), URL, header, dan body (JSON, form `x-www-form-urlencoded`, atau teks). `{{variabel}}` bisa dipakai di URL, header, dan body.
- **Autentikasi:** Basic (username + password) atau Bearer token. Token disimpan seperti password: tidak pernah dikirim ke browser dan tidak ikut di Export.
- **Respons:** timeout (bawaan 30 detik). Kalau status 400 ke atas, run berhenti; ini bisa dimatikan supaya status error bisa dicek di Verify.
- **Simpan nilai:** nilai JSON lewat path (`data.items[0].id`), status code, header respons, seluruh isi respons, atau waktu respons dalam ms.

Contoh: Login (POST) → simpan `token` → Ambil data (Bearer `{{token}}`) → simpan `data.status` ke `status_order` → Verify `{{status_order}}` sama dengan `PAID`.

### Hit Job (SSH)

Menjalankan perintah atau job di server lewat SSH.

- **Server:** host, port (bawaan 22), username, lalu login dengan password atau private key. Private key berupa path file di komputer yang menjalankan QAnvas (misal `~/.ssh/id_rsa`), dengan passphrase opsional.
- **Perintah:** boleh beberapa baris (dijalankan seperti script shell) dan boleh memakai `{{variabel}}`. Folder kerja opsional.
- **Hasil:** output tampil langsung di log selama job berjalan (200 baris pertama; stderr berwarna kuning). Job dianggap berhasil kalau exit code sama dengan yang diisi (bawaan 0), dan dihentikan kalau melewati timeout.
- **Simpan nilai:** seluruh output, bagian output lewat regex (misal `Diproses: (\d+) data`), exit code, atau stderr.

### Skenario

URL awal, lalu daftar langkah:

| Aksi | Butuh XPath | Nilai |
|---|---|---|
| Buka URL | – | URL |
| Klik | ✓ | – |
| Isi teks | ✓ | teks (tidak ditulis ke log) |
| Pastikan terlihat | ✓ | – |
| Pastikan teks | ✓ | teks yang harus ada di elemen |
| Tunggu (ms) | – | durasi |
| **Ambil nilai** | ✓ | yang diambil (lihat di bawah) dan nama variabel |
| **Ambil gaya tulisan** | ✓ | nama variabel: warna, tebal, ukuran, miring, coret/garis bawah, huruf kapital, latar |
| **Ambil tabel** | ✓ (tabel) | nama variabel: header dan semua baris dari `<table>` |
| **Klik & download** | ✓ (tombol) | menangkap file yang diunduh browser; file ini jadi "file terakhir" untuk Baca File / Upload |

Pilihan **Ambil nilai**: teks, nilai input, atribut (`href`, `class`, …), jumlah elemen yang cocok, terlihat?, aktif?, tercentang?, dan **hasil ekspresi XPath** seperti `count(//table//tbody/tr)`, `sum(//td[@class='nominal'])`, atau `normalize-space(//h1)`.

Setiap langkah menunggu elemen siap sampai `STEP_TIMEOUT_MS` (bawaan 15 detik).

**Tampilkan browser**: centang supaya jendela browser muncul dan langkah-langkahnya terlihat saat berjalan (elemen yang sedang diproses diberi sorotan); matikan supaya berjalan tersembunyi (*headless*, bawaan). Saat ditampilkan, **Kecepatan** bisa dibuat *Pelan* (jeda 0,5 dtk per langkah) atau *Sangat pelan* (1,5 dtk). Pilihan ini per kartu: kalau dalam satu workflow ada skenario yang ditampilkan dan yang tersembunyi, browser dibuka ulang dan **sesi login tetap terbawa**. Jendela muncul di komputer yang menjalankan QAnvas; di server tanpa layar, kartu berhenti dengan pesan yang jelas. `HEADLESS=false` di `.env` tetap menampilkan semua skenario.

**Screenshot otomatis** (per kartu): *Di akhir skenario* (bawaan), *Setiap langkah*, atau *Hanya saat gagal*. Saat gagal, screenshot selalu diambil.

**Screenshot setelah langkah ini** (per langkah): *Layar yang terlihat*, *Satu halaman penuh*, atau *Elemen ini saja* (hanya elemen XPath langkah itu, misalnya angka saldo), dengan **keterangan** opsional yang tampil di report. Pilihan langkah dipakai walaupun screenshot otomatis kartu bukan *Setiap langkah*.

Semua screenshot ikut masuk ke report kartu Generate Report dan link-nya ditulis di log.

### Generate Report

Membuat report hasil run sebagai **HTML** dan/atau **PDF** di folder hasil run (`data/runs/<runId>/`); link-nya muncul di log.

- **Selalu dijalankan paling akhir**, juga saat ada kartu yang gagal, jadi kegagalannya ikut tercatat. Kartu ini boleh disambung di mana saja atau tidak disambung sama sekali; sambungannya tidak mengubah urutan kartu lain.
- Isi: ringkasan (status LULUS/GAGAL, waktu, durasi, jumlah kartu lulus/gagal/tidak dijalankan, jumlah kondisi Verify yang lolos), tabel status setiap kartu, error kartu yang gagal, **tabel kondisi Verify** (kondisi, hasil, lulus/gagal), dan **screenshot Skenario**.
- Opsional: log setiap kartu (bawaan aktif) dan daftar variabel.
- HTML adalah satu file mandiri (gambar dan gaya ada di dalamnya), jadi bisa langsung dibagikan. PDF berukuran A4 dengan nomor halaman.
- Kartu yang tidak sempat dijalankan karena run berhenti ditandai *Tidak dijalankan*.

## Repository: skenario bersama di GitLab atau GitHub

Supaya seluruh tim memakai skenario yang sama, QAnvas bisa dihubungkan ke satu project **GitLab** (self-hosted atau gitlab.com) atau repo **GitHub** (github.com atau GitHub Enterprise) sebagai **satu sumber kebenaran**:

- **Branch resmi** (bawaan `main`) berisi skenario yang sudah disetujui, satu file per workflow di folder `workflows/` (misal `workflows/transfer-skn.qanvas.json`).
- Perubahan tidak langsung masuk ke versi resmi. Tombol **Ajukan perubahan** membuat branch baru dan **Merge Request** (GitLab) / **Pull Request** (GitHub) yang deskripsinya berisi daftar perubahan dalam bahasa biasa. Skenario baru jadi resmi setelah rekan lain menyetujui dan menggabungkannya di GitLab / GitHub (maker–checker).
- Riwayat, siapa mengubah apa, dan siapa yang menyetujui tercatat di GitLab / GitHub.
- **Password, token, passphrase, dan nilai variabel rahasia tidak pernah dikirim ke repo**. Saat mengambil versi resmi, rahasia yang sudah ada di laptop Anda tetap dipakai. Pilihan profil lingkungan juga tetap pribadi.

Tim QA tidak perlu paham Git. Semua lewat tombol **Repository** di toolbar:

| Status | Artinya | Tombol |
|---|---|---|
| Sama dengan versi resmi | isinya persis versi yang disetujui | — |
| Ada versi resmi lebih baru | orang lain sudah mengubahnya dan disetujui | **Ambil versi terbaru** |
| Perubahan belum diajukan | Anda mengubahnya | **Ajukan perubahan**, Lihat perbedaan |
| Menunggu review | Merge Request Anda belum digabung | Buka MR; **Kirim perubahan terbaru** kalau Anda mengubah lagi |
| Versi resmi juga berubah | Anda dan orang lain sama-sama mengubah | **Ambil versi terbaru**, perubahan Anda disimpan sebagai salinan “(draft saya)” |
| Belum di repo / Hanya di repo | workflow baru di laptop / skenario resmi yang belum Anda punya | **Ajukan ke repo** / **Ambil** |

### Melihat perbedaan

**Lihat perbedaan** membuka kanvas kecil yang membandingkan dua versi skenario:

- Kartu **baru** bergaris hijau, **dihapus** merah putus-putus (dicoret), **diubah** kuning dengan jumlah nilai yang berubah, **digeser** biru dengan bayangan posisi lamanya.
- Sambungan baru hijau tebal, sambungan yang dihapus merah putus-putus.
- Di bawahnya setiap nilai yang berbeda (XPath, URL, query, kolom, kondisi, header, variabel workflow, …) dalam tabel *sebelum → sesudah*. Bagian teks yang berbeda disorot, misal hanya `text()='Masuk'` → `@data-testid='btn-login'` di dalam XPath.
- Langkah atau kolom yang disisipkan di tengah terbaca *ditambah* (langkah sesudahnya tidak ikut dianggap berubah), dan item yang hanya dipindah urutannya terbaca *urutan 1 → 2*.
- Klik kartu untuk melihat perubahan kartu itu saja; seret untuk menggeser, roda mouse untuk zoom.
- Di tab **Skenario** (perubahan di laptop ini), setiap perubahan punya tombol **Kembalikan** ke isi versi resmi, tanpa perlu menyunting manual:
  - **Kembalikan semua posisi** / **Kembalikan posisi**: kartu kembali persis ke koordinat versi resmi.
  - **Kembalikan** di satu baris nilai (XPath, URL, kolom, …), **Buang** / **Pulihkan** untuk langkah atau kolom yang ditambah / dihapus (termasuk urutan yang dipindah).
  - **Kembalikan kartu**, **Buang kartu** (kartu baru), **Pulihkan kartu** (kartu yang terhapus, beserta sambungannya), serta sambungan dan variabel workflow.
  - Password dan nilai variabel rahasia di laptop tetap dipakai. **Batalkan** membatalkan Kembalikan terakhir.

Bisa dipakai di dua tempat:

- Tab **Skenario**: versi resmi dibandingkan dengan workflow di laptop ini.
- Tab **Pengajuan**: semua Merge Request terbuka ke branch resmi (dari siapa pun) yang mengubah skenario. Reviewer bisa membandingkan versi yang diajukan dengan versi resmi kartu per kartu, lalu menyetujuinya di GitLab.

Penanda di tombol Repository (misal `v12` atau `draft`) menunjukkan versi workflow yang sedang dibuka. Setiap run mencatat versi skenario di log dan di **Generate Report**, misal *Resmi v12 · disetujui Andi · 18/12/2026 · commit 1a2b3c4d*. Nomor versi = jumlah perubahan file itu di branch resmi.

### Menyiapkan di GitLab kantor (sekali, oleh lead QA)

1. Buat project, misal `qa/qanvas-skenario`, dengan branch `main`.
2. **Settings → Repository → Protected branches**: `main` → *Allowed to push and merge*: *No one* untuk push, *Maintainers* untuk merge. Dengan begitu perubahan hanya bisa masuk lewat Merge Request.
3. Opsional (GitLab Premium): **Settings → Merge requests → Approvals**, minimal 1 approval dan pengaju tidak boleh menyetujui sendiri.
4. Anggota tim minimal role *Developer* (untuk membuat branch dan Merge Request).

### Menyiapkan di GitHub (sekali, oleh lead QA)

1. Buat repo, misal `bank-qa/qanvas-skenario`, dengan branch `main`.
2. **Settings → Branches → Add branch protection rule** (atau *Rulesets*) untuk `main`: centang *Require a pull request before merging* dan *Require approvals* (minimal 1). Dengan begitu perubahan hanya bisa masuk lewat Pull Request yang disetujui orang lain.
3. **Settings → General → Automatically delete head branches**, supaya branch pengajuan terhapus setelah digabung.
4. Anggota tim minimal role *Write*.

Nama yang tampil di label versi (misal *disetujui Andi Wijaya*) diambil dari nama di profil GitHub; kalau kosong, dipakai username.

### Menghubungkan QAnvas (setiap anggota tim)

1. Buat Personal Access Token milik sendiri:
   - **GitLab**: *Preferences → Access Tokens*, scope `api`.
   - **GitHub**: *Settings → Developer settings → Personal access tokens*. Token *fine-grained*: pilih repo skenario, izin **Contents** dan **Pull requests** = *Read and write*. Atau token *classic* dengan scope `repo`.
2. Di QAnvas: **Repository → Pengaturan**, pilih penyedia (GitLab / GitHub), isi alamat (`https://gitlab.kantor.co.id`, `https://github.com`, atau alamat GitHub Enterprise), project / repo (`grup/nama-project` atau `owner/nama-repo`), branch resmi, folder, dan token → **Tes koneksi** → **Simpan**.
3. Token disimpan di `data/repo.json` di laptop itu saja (izin file 0600) dan tidak pernah dikirim ke browser.

Kalau GitLab / GitHub Enterprise kantor memakai sertifikat internal (galat *sertifikat tidak dipercaya*), jalankan QAnvas dengan sertifikat CA kantor:

```bash
NODE_EXTRA_CA_CERTS=/path/ke/ca-kantor.pem npm run dev
```

Kalau pengaturan dipindah ke repo lain (misal dari GitLab ke GitHub), keterkaitan workflow ke repo lama diabaikan: workflow terlihat *Belum di repo* dan bisa diajukan ulang.

Kalau tim sudah punya file Export lama, cukup Import di salah satu laptop lalu **Ajukan ke repo**; anggota lain mengambilnya dari daftar *Hanya di repo*.

## Keamanan

- Password, token (Hit API), dan passphrase (Hit Job) diisi langsung di kartu dan disimpan apa adanya di `data/workflows/*.json`. Folder `data/` sudah masuk `.gitignore`; jangan dibagikan atau di-commit.
- API tidak pernah mengirim password, token, atau passphrase ke browser; yang dikirim hanya `********`. Untuk menggantinya, ketik ulang di kartu.
- **Export** mengunduh workflow sebagai file `.json` (nama file dari nama workflow) tanpa password, token, atau passphrase. **Import** membaca file `.json` (pilih atau seret ke jendela), menampilkan ringkasan isinya, lalu bisa dibuat sebagai **workflow baru** atau **mengganti isi** workflow yang sedang dibuka. Header yang Anda isi sendiri (misal `Authorization`) tetap ikut, jadi untuk token lebih aman memakai pilihan Autentikasi.
- Variabel workflow yang dicentang **Rahasia** diperlakukan sama: tidak dikirim ke browser, tidak ikut Export, dan disamarkan di log.
- Teks pada langkah **Isi teks** (misalnya password login aplikasi yang diuji) disimpan apa adanya di file workflow.
- File skenario di repo bersama (panel Repository) dibuat tanpa password, token, passphrase, dan nilai variabel rahasia. Token GitLab / GitHub disimpan di `data/repo.json`, tidak dikirim ke browser.
- Aplikasi ini **belum punya login**. Jalankan hanya di komputer sendiri atau jaringan internal. Jangan dibuka ke internet sebelum ditambah autentikasi.


## API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/workflows` | daftar workflow |
| POST | `/api/workflows` | buat workflow |
| GET / PUT / DELETE | `/api/workflows/:id` | baca / simpan / hapus |
| POST | `/api/workflows/:id/run` | jalankan, mengembalikan `{ runId }` |
| GET | `/api/runs/:id` | status dan log run |
| GET | `/api/runs/:id/events` | stream log (SSE) |
| POST | `/api/uploads` | unggah file (multipart, field `file`) |
| POST | `/api/generate/preview` | pratinjau data Generate File |
| POST | `/api/db/test` | tes koneksi Database |
| GET | `/runs/:runId/:file` | file hasil run |
| GET / PUT | `/api/repo/config` | pengaturan repo GitLab / GitHub (token tampil `********`) |
| POST | `/api/repo/test` | tes koneksi GitLab / GitHub |
| GET | `/api/repo/status` | status semua workflow terhadap versi resmi |
| GET | `/api/repo/local?id=` | versi skenario workflow (tanpa menghubungi GitLab / GitHub) |
| GET | `/api/repo/diff?id=` | perbedaan dengan versi resmi, dalam bahasa biasa |
| POST | `/api/repo/pull` | ambil versi resmi (`{ id }` atau `{ path }`, `force`, `keepCopy`) |
| POST | `/api/repo/submit` | ajukan perubahan (branch + Merge Request) |
| GET | `/api/repo/proposals` | Merge Request terbuka yang mengubah skenario |
| GET | `/api/repo/proposal?iid=&path=` | isi skenario di Merge Request dan di versi resmi |
