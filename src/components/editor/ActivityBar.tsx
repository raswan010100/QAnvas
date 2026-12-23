"use client";
// Bilah ikon paling kiri (seperti VS Code / IntelliJ): pilih Explorer (project, folder, file) atau daftar Kartu.
// Klik ikon yang sedang aktif untuk menutup panelnya.
import { FolderTree, Shapes } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLayout, type LeftView } from "@/stores/layout";
import { changeLeft } from "./left-panel";

const ITEMS: { view: LeftView; label: string; icon: typeof FolderTree }[] = [
  { view: "explorer", label: "Explorer: project, folder, dan file", icon: FolderTree },
  { view: "cards", label: "Kartu: seret ke kanvas", icon: Shapes },
];

export function ActivityBar() {
  const view = useLayout((s) => s.leftView);
  const open = useLayout((s) => s.leftOpen);
  return (
    <nav aria-label="Panel kiri" className="flex w-12 flex-none flex-col items-center gap-1 border-r border-line bg-canvas py-2 max-[900px]:hidden">
      {ITEMS.map(({ view: v, label, icon: Icon }) => {
        const active = view === v && open;
        return (
          <button
            key={v}
            type="button"
            title={active ? `${label} (klik untuk menutup)` : label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => changeLeft(v, !(view === v && open))}
            className={cn(
              "relative grid size-10 place-items-center rounded-lg text-muted hover:bg-panel hover:text-ink",
              view === v && "text-ink",
              active && "bg-panel text-accent before:absolute before:-left-1 before:top-2 before:h-6 before:w-0.5 before:rounded-full before:bg-accent",
            )}
          >
            <Icon className="size-5" />
          </button>
        );
      })}
    </nav>
  );
}
