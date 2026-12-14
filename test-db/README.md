# Database uji lokal (macOS + Homebrew)

Folder ini menyiapkan database **PostgreSQL** dan **MySQL** di Mac untuk mencoba kartu Database, Verify, dan Generate File.

| File | Isi |
|---|---|
| `data.sql` | tabel `nasabah` (10 baris) dan `transaksi` (6 baris), SQL standar untuk kedua database |
| `data-tambahan.sql` | 100 nasabah tambahan (id 11–110), termasuk data tepi: email kosong, nama dengan apostrof, saldo 0 |
| `setup-postgres.sql` | membuat user `qa_tester`, database `qa_test`, lalu mengisi datanya |
| `setup-mysql.sql` | sama, untuk MySQL / MariaDB |
| `contoh-workflow.json` | workflow siap Import: baca kedua DB → bandingkan → buat file dari data DB |

Semua perintah di bawah dijalankan di Terminal, **dari folder `qa-flow`**. Skrip setup aman dijalankan ulang; datanya dikembalikan ke kondisi awal.

## 1. PostgreSQL

```bash
brew install postgresql@18
brew services start postgresql@18

# psql belum ada di PATH karena formula ini "keg-only"
echo 'export PATH="$(brew --prefix postgresql@18)/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
psql --version

psql -d postgres -f test-db/setup-postgres.sql
```

Baris terakhir menampilkan `jumlah_nasabah = 110` kalau berhasil.

## 2. MySQL

```bash
brew install mysql
brew services start mysql
mysql --version

cat test-db/setup-mysql.sql test-db/data.sql test-db/data-tambahan.sql | mysql -u root
```

Instalasi Homebrew membuat user `root` tanpa password, jadi perintah di atas langsung jalan. Kalau `root` Anda sudah diberi password, ganti `mysql -u root` di ujung perintah menjadi `mysql -u root -p`.

## Menambah 100 data ke database yang sudah ada

Skrip setup sudah otomatis memuat `data-tambahan.sql`. Kalau database sudah terlanjur dibuat dengan 10 data saja, jalankan:

```bash
psql -d qa_test -U qa_tester -f test-db/data-tambahan.sql                 # PostgreSQL
mysql -u qa_tester -pqa_rahasia qa_test < test-db/data-tambahan.sql      # MySQL
```

Isi data setelahnya: 110 nasabah (81 AKTIF, 26 NONAKTIF, 3 BLOKIR), 28 di cabang JKT, 7 tanpa email, 15 bersaldo 0.

## 3. Isian kartu Database di QAnvas

| Isian | PostgreSQL | MySQL |
|---|---|---|
| Jenis database | PostgreSQL | MySQL / MariaDB |
| Host | `127.0.0.1` | `127.0.0.1` |
| Port | `5432` | `3306` |
| Database | `qa_test` | `qa_test` |
| Username | `qa_tester` | `qa_tester` |
| Password | `qa_rahasia` | `qa_rahasia` |
| SSL | mati | mati |

Tekan **Tes koneksi** untuk memastikan. Atau langsung **Import** file `contoh-workflow.json` (tombol Import di toolbar → pilih file → **Buat workflow baru**), lalu tekan **Jalankan**.

## Contoh query

```sql
SELECT no_rekening, nama, cabang, saldo FROM nasabah WHERE status = 'AKTIF' ORDER BY id;
SELECT count(*) AS jumlah FROM transaksi WHERE status = 'SUKSES';
SELECT n.nama, t.no_ref, t.nominal FROM transaksi t JOIN nasabah n ON n.no_rekening = t.no_rekening;
UPDATE nasabah SET saldo = saldo + 1000 WHERE id = 1;   -- matikan "Hanya baca" dulu
```

## Kalau ada masalah

- **`connection refused`**: servernya belum jalan. Cek dengan `brew services list`, lalu `brew services restart postgresql@18` atau `brew services restart mysql`.
- **PostgreSQL tidak mau start setelah Mac mati mendadak**: hapus file kunci lama `rm "$(brew --prefix)/var/postgresql@18/postmaster.pid"`, lalu start lagi.
- **Port sudah dipakai** (misalnya ada PostgreSQL dari Postgres.app atau Docker): hentikan yang lain, atau ganti Port di kartu sesuai server yang dipakai.
- **`psql: command not found`**: buka jendela Terminal baru setelah langkah `echo 'export PATH=…'`.
- **`ERROR 1064 … near 'SOURCE …'`**: skrip MySQL versi lama dijalankan. Pakai perintah `cat … | mysql -u root` di atas.
- **Mengembalikan data ke awal**: jalankan lagi skrip setup-nya.
- **Menghapus semuanya**: `brew services stop postgresql@18 mysql`, lalu `brew uninstall postgresql@18 mysql`.
