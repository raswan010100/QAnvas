"use client";
// Ditampilkan saat workflow ini sudah dibuka di tab lain. Mengedit di dua tab tidak aman
// (tersimpan ke file yang sama tanpa penguncian → saling menimpa), jadi tab ini dikunci.
import { Loader2, MonitorX } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TabLockOverlay({ onTakeOver, taking = false }: { onTakeOver: () => void; taking?: boolean }) {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-ink/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-warning/20 text-[#8a6500] dark:text-warning">
          <MonitorX className="size-6" />
        </div>
        <h2 className="mb-1.5 font-display text-lg font-semibold">Workflow ini sedang dibuka di tab lain</h2>
        <p className="mb-5 text-[13.5px] text-muted">
          Agar perubahan tidak saling menimpa, satu workflow hanya bisa diedit di satu tab. Tutup tab ini dan lanjutkan di tab
          sebelumnya, atau ambil alih di sini — perubahan di tab yang satunya disimpan dulu, halaman ini dimuat ulang dengan
          versi terbaru, dan tab yang satunya menjadi hanya-baca.
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="primary" onClick={onTakeOver} disabled={taking}>
            {taking ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Memuat versi terbaru…
              </>
            ) : (
              "Ambil alih di tab ini"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
