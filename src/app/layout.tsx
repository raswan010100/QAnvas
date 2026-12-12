import type { Metadata } from "next";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "QAnvas",
  description: "Workflow builder untuk QA automation",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: atribut data-theme dipasang skrip di bawah sebelum React berjalan
    <html lang="id" suppressHydrationWarning>
      <head>
        {/* pasang tema tersimpan sebelum halaman tampil, supaya tidak berkedip terang → gelap */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600&family=Inter:wght@400;500;600&family=JetBrains+Mono&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
