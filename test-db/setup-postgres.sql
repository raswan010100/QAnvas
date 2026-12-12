-- Siapkan database uji QA Flow di PostgreSQL.
-- Jalankan dari folder qa-flow:  psql -d postgres -f test-db/setup-postgres.sql
-- Hasil: user qa_tester (password qa_rahasia), database qa_test berisi tabel nasabah & transaksi.

-- user dibuat hanya kalau belum ada, jadi skrip ini aman dijalankan ulang
SELECT 'CREATE ROLE qa_tester LOGIN PASSWORD ''qa_rahasia'''
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qa_tester') \gexec

SELECT 'CREATE DATABASE qa_test OWNER qa_tester'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'qa_test') \gexec

-- pindah ke database qa_test sebagai qa_tester, supaya tabel dimiliki user itu
\connect qa_test qa_tester
\i test-db/data.sql
\i test-db/data-tambahan.sql

SELECT count(*) AS jumlah_nasabah FROM nasabah;
