-- Siapkan database uji QAnvas di MySQL / MariaDB.
-- Jalankan dari folder qa-flow (ketiga file digabung lewat cat, karena MySQL versi baru
-- tidak menjalankan perintah SOURCE dari skrip yang dikirim lewat pipa):
--   cat test-db/setup-mysql.sql test-db/data.sql test-db/data-tambahan.sql | mysql -u root
-- Hasil: user qa_tester (password qa_rahasia), database qa_test berisi tabel nasabah & transaksi.

CREATE DATABASE IF NOT EXISTS qa_test CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'qa_tester'@'localhost' IDENTIFIED BY 'qa_rahasia';
CREATE USER IF NOT EXISTS 'qa_tester'@'127.0.0.1' IDENTIFIED BY 'qa_rahasia';
GRANT ALL PRIVILEGES ON qa_test.* TO 'qa_tester'@'localhost';
GRANT ALL PRIVILEGES ON qa_test.* TO 'qa_tester'@'127.0.0.1';
FLUSH PRIVILEGES;

-- tabel dan data dari data.sql + data-tambahan.sql (disambung di perintah cat di atas)
USE qa_test;
