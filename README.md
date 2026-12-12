# QAnvas

*Draw your tests, run your quality.*

Workflow builder untuk QA automation bergaya n8n. Kartu di-drag ke kanvas, disambungkan, lalu dijalankan.

- **Next.js 16** (App Router) + **React 19** + **TypeScript**: UI dan API dalam satu project
- **Tailwind CSS 4** + komponen ala shadcn/ui, ikon **lucide-react**, state **zustand**
- **Playwright**: menjalankan kartu *Skenario* (XPath) dan membuat PDF
- **ssh2-sftp-client / basic-ftp**: upload & download file
- **mysql2 / pg / mssql / node:sqlite**: kartu *Database*

> Versi Express.js yang lama ada di branch `express_js`.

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
│       └── db/test/                    tes koneksi Database
├── components/
│   ├── ui/                           ← komponen dasar: Button, Input, Select, Field, Segmented, ItemCard, Dialog, …
│   ├── editor/                       ← EditorApp (tata letak), Toolbar, dialog Import/Export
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
│   └── sql.ts                          deteksi query "hanya baca"
└── server/                           ← hanya berjalan di server
    ├── store.js                        simpan workflow (file JSON di data/)
    ├── http.ts                         bantuan route handler
    └── engine/                         mesin run
        ├── runner.js                   urutkan kartu, eksekusi, kirim event
        ├── vars.js                     variabel {{...}}, pembaca angka
        ├── datagen.js                  pembuat data Generate File
        ├── db.js                       koneksi database + cek hasil
        └── nodes/                      upload, download, generate, database, scenario, readfile, verify

data/                                 ← dibuat otomatis, sudah di .gitignore
├── workflows/<id>.json
├── uploads/
└── runs/<runId>/                       run.json + screenshot + file hasil
```

## Cara kerja

1. Editor (client) memuat workflow dari halaman server, lalu menyimpannya otomatis lewat `PUT /api/workflows/:id` setiap ada perubahan.
2. Tombol **Jalankan** menyimpan dulu, lalu memanggil `POST /api/workflows/:id/run`.
3. `server/engine/runner.js` mencari kartu **Start**, mengikuti sambungan, dan mengurutkan kartu secara topologis. Kartu yang tidak tersambung ke Start tidak ikut dijalankan.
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
- Di Skenario dan Database, variabel disisipkan per langkah atau per query, jadi nilai yang baru diambil bisa langsung dipakai di langkah berikutnya dalam kartu yang sama.
- Kalau variabel belum ada, kartu gagal dengan pesan yang menyebutkan daftar variabel yang tersedia.
- Tab **Variabel** di bawah log menampilkan semua nilai dari run terakhir. Di panel kartu, klik chip `{{nama}}` untuk menyisipkannya ke kolom yang sedang aktif.
- **Hati-hati dengan SQL:** nilai variabel disisipkan apa adanya. Untuk teks, beri tanda kutip, misalnya `WHERE email = '{{email}}'`.

## Kartu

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
| Teks tetap | nilai | `Aktif` |
| Urutan | mulai dari, langkah | `1001, 1002, 1003` |
| Pola | teks dengan token | `INV-{urut}-{acak:4}` → `INV-1-3542` |
| Data acak realistis | nama, email, telepon, alamat, kota, perusahaan, username, UUID, kata, kalimat | `Sadina Azzahra` |
| Angka acak | min, max, desimal | `309808` |
| Tanggal acak | dari, sampai, format | `21/02/2026` |
| Pilih dari daftar | `Jakarta, Bandung, Surabaya` | `Bandung` |
| Dari variabel | variabel daftar/tabel + kolom yang diambil | baris ke-1 data variabel, baris ke-2, … |

Token pola (bisa digabung bebas dengan teks tetap):

| Token | Hasil | Contoh |
|---|---|---|
| `{acak:N}` | N digit angka acak | `{acak:4}` → `0471` |
| `{huruf:N}` | N huruf besar acak | `{huruf:3}` → `QKD` |
| `{kecil:N}` | N huruf kecil acak | `{kecil:3}` → `mxa` |
| `{alnum:N}` | N huruf besar + angka acak | `{alnum:6}` → `7KQ2ZD` |
| `{hex:N}` | N karakter heksadesimal | `{hex:8}` → `9f3a0c1e` |
| `{urut}` / `{urut:N}` | nomor urut baris (diisi nol sampai N digit) | `{urut:5}` → `00001` |
| `{angka:min-max}` | angka acak dalam rentang | `{angka:1-31}` → `17` |
| `{pilih:A\|B\|C}` | salah satu pilihan | `{pilih:L\|P}` → `P` |
| `{tahun}` `{bulan}` `{hari}` | tanggal hari ini | `2026`, `12`, `07` |
| `{nama kolom}` | nilai kolom sebelumnya di baris yang sama | `Pelanggan {nama} ({id})` |
| `{variabel.kolom}` | nilai kolom dari variabel daftar/tabel di baris yang sama | `{nasabah.cabang}-{nasabah.no_rekening}` → `JKT-1234567890` |

Contoh: `L00003{acak:13}` → `L000038264019375521`, `L{urut:5}{alnum:13}` → `L00001K7Q2ZD9M0X4PA`, `INV-{tahun}{bulan}-{urut:4}` → `INV-202612-0001`. N maksimal 100. Token yang salah tulis langsung ditandai ⚠ di kartu.

**Data dari kartu sebelumnya (misalnya hasil query Database):**

1. Di kartu Database, isi *Simpan hasil ke variabel* (misal `nasabah`) dengan pilihan **Seluruh tabel**. Pilihan *Satu kolom (daftar)* juga bisa.
2. Di Generate File, tambahkan kolom berjenis **Dari variabel**, lalu pilih variabel dan kolom yang diambil. Kolom yang tidak dipilih tidak masuk ke file, dan nama serta urutan kolom file bebas. Nama kolom tidak membedakan huruf besar/kecil.
3. Atau tekan **Petakan dari variabel…**, centang kolom yang dibutuhkan, dan kolomnya dibuatkan sekaligus. Daftar variabel dan kolomnya diambil dari run terakhir, jadi jalankan workflow sekali dulu.
4. Untuk menggabungkan beberapa kolom atau menambah teks/data acak, pakai jenis **Pola** dengan token `{variabel.kolom}`.

Baris ke-1 file diisi baris ke-1 data variabel, baris ke-2 diisi baris ke-2, dan seterusnya. **Jumlah baris** bisa *Angka tetap* atau *Ikuti data variabel* (jumlah baris file = jumlah data saat run). Kalau datanya kurang dari jumlah baris file, pilih **Kosongkan sisanya**, **Ulang dari baris pertama**, atau **Gagalkan kartu**. Jumlah data dan peringatan "data kurang" ditulis di log. Variabel yang berisi satu nilai saja tidak bisa dipakai di sini; untuk nilai yang sama di semua baris, pakai *Teks tetap* dengan `{{nama}}`.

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
| Keberadaan | kosong, tidak kosong, ada di daftar (`A, B, C` atau `{{daftar}}`), tidak ada di daftar |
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

## Keamanan

- Password, token (Hit API), dan passphrase (Hit Job) diisi langsung di kartu dan disimpan apa adanya di `data/workflows/*.json`. Folder `data/` sudah masuk `.gitignore`; jangan dibagikan atau di-commit.
- API tidak pernah mengirim password, token, atau passphrase ke browser; yang dikirim hanya `********`. Untuk menggantinya, ketik ulang di kartu.
- Export JSON tidak menyertakan password, token, atau passphrase. Header yang Anda isi sendiri (misal `Authorization`) tetap ikut, jadi untuk token lebih aman memakai pilihan Autentikasi.
- Teks pada langkah **Isi teks** (misalnya password login aplikasi yang diuji) disimpan apa adanya di file workflow.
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
