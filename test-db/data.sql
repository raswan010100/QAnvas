-- Tabel dan data contoh untuk mencoba kartu Database, Verify, dan Generate File.
-- Ditulis dengan SQL standar, jadi berjalan di PostgreSQL dan MySQL/MariaDB.
-- Dijalankan oleh setup-postgres.sql / setup-mysql.sql; aman dijalankan ulang (tabel dibuat ulang).

DROP TABLE IF EXISTS transaksi;
DROP TABLE IF EXISTS nasabah;

CREATE TABLE nasabah (
  id          INT PRIMARY KEY,
  no_rekening VARCHAR(20) NOT NULL UNIQUE,
  nama        VARCHAR(100) NOT NULL,
  email       VARCHAR(100),
  cabang      VARCHAR(10) NOT NULL,
  saldo       DECIMAL(15, 2) NOT NULL DEFAULT 0,
  status      VARCHAR(10) NOT NULL DEFAULT 'AKTIF',
  dibuat      DATE NOT NULL
);

INSERT INTO nasabah (id, no_rekening, nama, email, cabang, saldo, status, dibuat) VALUES
  (1,  '1234567890', 'Budi Santoso',    'budi@contoh.id',  'JKT', 5000000.00,  'AKTIF',    '2026-01-05'),
  (2,  '2345678901', 'Sari Wulandari',  'sari@contoh.id',  'BDG', 7500000.00,  'AKTIF',    '2026-01-12'),
  (3,  '3456789012', 'Andi Pratama',    'andi@contoh.id',  'SBY', 1200000.00,  'AKTIF',    '2026-02-01'),
  (4,  '4567890123', 'Dewi Lestari',    'dewi@contoh.id',  'JKT', 0.00,        'NONAKTIF', '2026-02-14'),
  (5,  '5678901234', 'Rizky Maulana',   'rizky@contoh.id', 'MDN', 25000000.00, 'AKTIF',    '2026-03-03'),
  (6,  '6789012345', 'Putri Ayu',       'putri@contoh.id', 'BDG', 340000.50,   'AKTIF',    '2026-03-20'),
  (7,  '7890123456', 'Fajar Nugroho',   NULL,              'SBY', 980000.00,   'BLOKIR',   '2026-04-08'),
  (8,  '8901234567', 'Maya Sari',       'maya@contoh.id',  'JKT', 15750000.00, 'AKTIF',    '2026-05-17'),
  (9,  '9012345678', 'Hendra Wijaya',   'hendra@contoh.id','MKS', 4200000.00,  'AKTIF',    '2026-06-30'),
  (10, '0123456789', 'Lina Marlina',    'lina@contoh.id',  'MDN', 60000.00,    'AKTIF',    '2026-07-11');

CREATE TABLE transaksi (
  id          INT PRIMARY KEY,
  no_ref      VARCHAR(30) NOT NULL UNIQUE,
  no_rekening VARCHAR(20) NOT NULL REFERENCES nasabah (no_rekening),
  jenis       VARCHAR(10) NOT NULL,
  nominal     DECIMAL(15, 2) NOT NULL,
  status      VARCHAR(10) NOT NULL,
  waktu       TIMESTAMP NOT NULL
);

INSERT INTO transaksi (id, no_ref, no_rekening, jenis, nominal, status, waktu) VALUES
  (1, 'L000031000000000001', '1234567890', 'DEBIT',  150000.00,  'SUKSES', '2026-12-01 09:15:00'),
  (2, 'L000031000000000002', '2345678901', 'KREDIT', 2000000.00, 'SUKSES', '2026-12-01 10:02:00'),
  (3, 'L000031000000000003', '3456789012', 'DEBIT',  50000.00,   'GAGAL',  '2026-12-02 13:45:00'),
  (4, 'L000031000000000004', '1234567890', 'KREDIT', 750000.00,  'SUKSES', '2026-12-03 08:30:00'),
  (5, 'L000031000000000005', '5678901234', 'DEBIT',  1250000.00, 'PENDING','2026-12-04 16:20:00'),
  (6, 'L000031000000000006', '8901234567', 'DEBIT',  99000.00,   'SUKSES', '2026-12-05 11:11:00');
