import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Library server ini dipakai apa adanya dari node_modules (tidak di-bundle),
  // karena memuat binary / modul native (browser Playwright, driver database, ssh2).
  serverExternalPackages: [
    "playwright",
    "playwright-core",
    "ssh2-sftp-client",
    "ssh2",
    "basic-ftp",
    "mysql2",
    "pg",
    "mssql",
    "exceljs",
    "unpdf",
    "@faker-js/faker",
  ],
  turbopack: {
    // Mesin QA sengaja membaca/menulis file di path yang ditentukan pengguna (folder tujuan, file SQLite, …).
    // Peringatan "tracing seluruh project" hanya relevan untuk deploy serverless; QA Flow dijalankan dengan `next start`.
    ignoreIssue: [{ path: /src\/server\//, title: /Dynamic filesystem access/ }],
  },
};

export default nextConfig;
