-- Siapkan database uji QA Flow di MySQL / MariaDB.
-- Jalankan dari folder qa-flow:  mysql -u root < test-db/setup-mysql.sql
-- Hasil: user qa_tester (password qa_rahasia), database qa_test berisi tabel nasabah & transaksi.

CREATE DATABASE IF NOT EXISTS qa_test CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'qa_tester'@'localhost' IDENTIFIED BY 'qa_rahasia';
CREATE USER IF NOT EXISTS 'qa_tester'@'127.0.0.1' IDENTIFIED BY 'qa_rahasia';
GRANT ALL PRIVILEGES ON qa_test.* TO 'qa_tester'@'localhost';
GRANT ALL PRIVILEGES ON qa_test.* TO 'qa_tester'@'127.0.0.1';
FLUSH PRIVILEGES;

USE qa_test;
SOURCE test-db/data.sql;
SOURCE test-db/data-tambahan.sql;

SELECT count(*) AS jumlah_nasabah FROM nasabah;
