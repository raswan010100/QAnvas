"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, loadTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const OPTIONS: [Theme, string, typeof Sun][] = [
  ["light", "Terang", Sun],
  ["dark", "Gelap", Moon],
  ["system", "Ikuti sistem", Monitor],
];

/** Tombol di toolbar untuk memilih mode terang / gelap / ikut sistem. */
export function ThemeMenu() {
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // tutup menu saat klik di luar atau menekan Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(t: Theme) {
    applyTheme(t);
    setTheme(t);
    setOpen(false);
  }

  const Current = OPTIONS.find(([t]) => t === theme)![2];
  return (
    <div ref={box} className="relative">
      <Button variant="onAccent" size="icon" className="size-9" onClick={() => setOpen(!open)} title="Mode tampilan" aria-label="Mode tampilan" aria-haspopup="menu" aria-expanded={open}>
        <Current className="size-4" />
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 w-44 overflow-hidden rounded-lg border border-line bg-panel py-1 text-ink shadow-lg">
          <div className="px-3 pb-1 pt-1.5 text-[11px] font-semibold text-muted">Mode tampilan</div>
          {OPTIONS.map(([t, label, Icon]) => (
            <button
              key={t}
              type="button"
              role="menuitemradio"
              aria-checked={theme === t}
              onClick={() => choose(t)}
              className={cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] hover:bg-canvas", theme === t && "font-medium text-accent")}
            >
              <Icon className="size-4" />
              <span className="flex-1">{label}</span>
              {theme === t && <Check className="size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
