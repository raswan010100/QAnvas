"use client";
import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "qaflow.guide.hidden";

/** Panduan singkat di pojok kanvas untuk pengguna baru. Bisa ditutup (diingat di browser). */
export function GettingStarted({ onOpenHelp }: { onOpenHelp: () => void }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  if (hidden) return null;

  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };

  return (
    <div
      className="absolute bottom-3 left-3 z-10 w-80 max-w-[calc(100%-24px)] cursor-default rounded-xl border border-line bg-panel p-3.5 text-[13px] shadow-lg"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between">
        <b className="font-display text-sm">Cara mulai</b>
        <Button size="icon" variant="ghost" className="size-7" onClick={close} aria-label="Tutup panduan"><X className="size-4" /></Button>
      </div>
      <ol className="list-decimal space-y-1 pl-4 text-muted">
        <li>Seret kartu dari daftar kiri ke kanvas.</li>
        <li>Tarik titik bulat di kanan kartu ke kartu berikutnya.</li>
        <li>Klik kartu untuk mengisi detailnya di panel kanan.</li>
        <li>Tekan <b className="text-ink">▶</b> di kartu Start, lalu lihat hasilnya di Log.</li>
      </ol>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="primary" onClick={onOpenHelp}>Panduan lengkap</Button>
        <Button size="sm" onClick={close}>Sudah paham</Button>
      </div>
    </div>
  );
}
