# QA Flow

Workflow builder untuk QA automation bergaya n8n. Kartu di-drag ke kanvas, disambungkan, lalu dijalankan.

- **Express.js**: web server, REST API, dan menyajikan UI (fullstack dalam satu project)
- **Playwright**: menjalankan kartu *Skenario* (buka URL, klik, isi teks, cek elemen lewat XPath)
- **ssh2-sftp-client / basic-ftp**: menjalankan kartu *Upload File* ke server

## Menjalankan

Butuh Node.js 22.13 atau lebih baru (SQLite memakai modul bawaan `node:sqlite`).

```bash
npm install          # otomatis mengunduh Chromium untuk Playwright
cp .env.example .env # opsional, semua pengaturan punya nilai bawaan
npm run dev          # atau: npm start
```

Buka http://localhost:3000. Saat pertama dibuka, sebuah *Contoh workflow* dibuat otomatis.

Agar browser terlihat saat skenario berjalan (berguna untuk debug), set `HEADLESS=false` di `.env`.

## Struktur project

```
qa-flow/
├── public/
│   └── index.html            # UI editor (kanvas drag & drop, panel properti, log)
├── src/
│   ├── server.js             # entry point Express
│   ├── store.js              # simpan workflow (file JSON)
│   ├── routes/
│   │   ├── workflows.js      # CRUD workflow + endpoint run
│   │   ├── runs.js           # status run + stream log (Server-Sent Events)
│   │   ├── uploads.js        # terima file dari kartu Upload (multer)
│   │   ├── generate.js       # pratinjau data kartu Generate File
│   │   └── db.js             # tes koneksi kartu Database
│   └── engine/
│       ├── runner.js         # urutkan kartu mengikuti sambungan lalu eksekusi
│       ├── validate.js       # cek isian kartu sebelum dijalankan
│       ├── datagen.js        # pembuat data (kolom, seed, data negatif)
│       ├── db.js             # koneksi MySQL / PostgreSQL / SQL Server / SQLite
│       ├── vars.js           # variabel {{...}}, pembaca angka (Rp 1.250.000 → 1250000)
│       └── nodes/
│           ├── upload.js     # SFTP / FTP / FTPS / HTTP upload
│           ├── download.js   # SFTP / FTP / FTPS / HTTP download
│           ├── generate.js   # buat file CSV / XLSX / PDF
│           ├── database.js   # jalankan query + cek hasil
│           ├── readfile.js   # Baca File → variabel
│           ├── verify.js     # Verify: kondisi atas variabel
│           └── scenario.js   # Playwright: langkah-langkah XPath
└── data/                     # dibuat otomatis (sudah di .gitignore)
    ├── workflows/            # <id>.json
    ├── uploads/              # file yang diunggah dari UI
    └── runs/<runId>/         # run.json + screenshot
```

## Cara kerja eksekusi

1. Tombol **Jalankan** menyimpan workflow, lalu memanggil `POST /api/workflows/:id/run`.
2. `runner.js` mencari kartu **Start**, mengikuti sambungannya, dan mengurutkan kartu secara topologis. Kartu yang tidak tersambung ke Start tidak ikut dijalankan.
3. Setiap kartu divalidasi lalu dieksekusi. Kalau satu kartu gagal, run berhenti.
4. Log dan status kartu dikirim langsung ke UI lewat SSE (`GET /api/runs/:runId/events`).
5. Kartu Skenario menyimpan screenshot di akhir, atau saat gagal, ke `data/runs/<runId>/`. Link screenshot muncul di log.

Semua kartu Skenario dalam satu run memakai **browser context yang sama**. Jadi kalau skenario pertama login, skenario berikutnya sudah dalam keadaan login.

## Variabel

Kartu bisa menyimpan nilai ke **variabel**, lalu nilai itu dipakai di kartu mana pun dengan `{{nama}}`: di URL, XPath, SQL, nilai yang diketik, nilai harapan, dan kolom lainnya. Dengan begitu, data dari sumber yang berbeda (UI, file, database) bisa dibandingkan di kartu **Verify**.

| Pembuat variabel | Caranya |
|---|---|
| Skenario | aksi **Ambil nilai**, **Ambil gaya tulisan**, **Ambil tabel**, dan **Klik & download** (opsional: nama file) |
| Database | kolom **Simpan hasil ke variabel** di setiap query |
| Baca File | setiap baris **Ambil nilai** |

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
| Sumber | **Komputer**: file diunggah dulu ke server QA Flow (`data/uploads`). **URL**: file diunduh saat run. **Kartu sebelumnya**: file terakhir hasil kartu Download File atau Generate File di run yang sama. |
| Protokol | `sftp` (port 22), `ftp` / `ftps` (port 21), atau `http`. Untuk `http`, isi *URL endpoint*; file dikirim sebagai multipart field `file` dengan Basic Auth. |
| Host, Port, Username, Password | Kredensial server tujuan |
| Folder tujuan | Dibuat otomatis kalau belum ada (SFTP/FTP) |

### Download File

| Field | Keterangan |
|---|---|
| Protokol | `sftp`, `ftp`, `ftps`, atau `http`. Untuk `http`, isi *URL file*; username dan password opsional (Basic Auth). |
| Host, Port, Path file di server, Username, Password | Lokasi file di server sumber |
| Simpan ke | **Hasil run**: `data/runs/<runId>/`, link unduhnya muncul di log. **Folder lokal**: folder di komputer yang menjalankan QA Flow. |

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

Token pola: `{urut}`, `{tahun}`, `{bulan}`, `{hari}`, `{acak:N}` (N digit acak), dan `{nama kolom}` untuk memakai nilai kolom sebelumnya di baris yang sama, misalnya `Pelanggan {nama} ({id})`.

- **Seed:** dengan seed yang sama, datanya selalu sama di setiap run. Kalau dikosongkan, seed dipilih acak dan nilainya ditulis di log, sehingga run yang gagal bisa diulang dengan data yang persis sama.
- **Negatif %:** persentase baris yang salah satu nilainya diganti data rusak (kosong, spasi, `-999`, teks 300 karakter, `<script>`, emoji, `NULL`, tanggal `9999-99-99`, dan lain-lain), untuk menguji validasi import. Nomor barisnya ditulis di log. Mengubah persentase ini tidak mengubah isi data lainnya.
- **Pratinjau data:** menampilkan 8 baris pertama sebelum run. Baris merah adalah data negatif.

**Isi data, mode "Isi manual":** tempel tabel langsung dari Excel atau tulis CSV. Baris pertama adalah nama kolom.

**Opsi format:** CSV (pemisah koma, titik koma, atau tab; BOM UTF-8 opsional), XLSX (nama sheet; header tebal dan dibekukan), PDF (judul; otomatis landscape kalau lebih dari 6 kolom).

### Database

Menjalankan query berurutan ke **MySQL / MariaDB**, **PostgreSQL**, **SQL Server**, atau **SQLite**. Kartu ini cocok untuk menyiapkan data uji, membersihkannya, atau memastikan data di database sudah benar setelah skenario dijalankan.

- **Koneksi:** host, port, nama database, username, password, dan SSL. Untuk SQLite cukup path file. Tombol **Tes koneksi** langsung menampilkan versi server, atau pesan error yang jelas kalau gagal.
- **Hanya baca (aktif secara bawaan):** query selain SELECT/WITH/SHOW/EXPLAIN/PRAGMA ditolak sebelum dijalankan. Selain itu, sesi database juga dikunci: MySQL dan PostgreSQL memakai `READ ONLY`, SQLite dibuka read-only, dan SQL Server menjalankan setiap query dalam transaksi yang selalu di-rollback. Jadi query yang lolos dari pengecekan QA Flow tetap ditolak oleh database-nya. Matikan opsi ini hanya untuk database uji.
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

- Password server diisi langsung di kartu Upload File dan disimpan apa adanya di `data/workflows/*.json`. Folder `data/` sudah masuk `.gitignore`; jangan dibagikan atau di-commit.
- API tidak pernah mengirim password ke browser; yang dikirim hanya `********`. Untuk mengganti password, ketik ulang di kartu.
- Export JSON tidak menyertakan password.
- Teks pada langkah **Isi teks** (misalnya password login aplikasi yang diuji) disimpan apa adanya di file workflow.
- Aplikasi ini **belum punya login**. Jalankan hanya di komputer sendiri atau jaringan internal. Jangan dibuka ke internet sebelum ditambah autentikasi.

## API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/workflows` | daftar workflow |
| POST | `/api/workflows` | buat workflow |
| GET / PUT / DELETE | `/api/workflows/:id` | baca / simpan / hapus |
| POST | `/api/workflows/:id/run` | jalankan, mengembalikan `{ runId }` |
| GET | `/api/runs/:runId` | status dan log run |
| GET | `/api/runs/:runId/events` | stream log (SSE) |
| POST | `/api/uploads` | unggah file (multipart, field `file`) |

## Menambah jenis kartu baru

1. Buat handler di `src/engine/nodes/<nama>.js` dengan bentuk `export default async (node, ctx, shared) => { ... }`. Pakai `ctx.log(level, pesan)` untuk menulis log, dan lempar `Error` kalau gagal.
2. Daftarkan handler di objek `handlers` pada `src/engine/runner.js`.
3. Tambahkan aturan validasi di `src/engine/validate.js`.
4. Di `public/index.html`, tambahkan entri di `META`, `defaults()`, `problems()`, `side()`, dan sebuah `.tpl` di palet.
