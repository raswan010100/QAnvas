import { move } from "@/lib/utils";
import type { Update } from "../types";

type ArrayKeys<D> = { [K in keyof D]: D[K] extends unknown[] ? K : never }[keyof D];
type ItemOf<D, K extends keyof D> = D[K] extends (infer I)[] ? I : never;

/** Item yang sedang dilipat di panel kanan (disimpan di item supaya ikut saat dipindah, disalin, atau dibuka lagi). */
export const isCollapsed = (item: unknown) => !!(item as { _collapsed?: boolean } | null)?._collapsed;

/** Aksi standar untuk daftar di dalam data kartu: tambah, ubah, pindah, hapus, lipat. */
export function listEditor<D, K extends ArrayKeys<D>>(update: Update<D>, key: K) {
  type Item = ItemOf<D, K>;
  const list = (d: D) => d[key] as unknown as Item[];
  return {
    add: (item: Item) => update((d) => void list(d).push(item)),
    edit: (i: number, patch: Partial<Item>) => update((d) => void Object.assign(list(d)[i] as object, patch)),
    move: (i: number, dir: -1 | 1) => update((d) => void ((d[key] as unknown) = move(list(d), i, i + dir))),
    /** pindahkan item ke posisi lain (seret dan lepas); to = posisi baru setelah item diangkat */
    moveTo: (from: number, to: number) =>
      update((d) => {
        const items = list(d);
        if (from === to || from < 0 || from >= items.length) return;
        const [item] = items.splice(from, 1);
        items.splice(Math.max(0, Math.min(to, items.length)), 0, item);
      }),
    remove: (i: number) => update((d) => void list(d).splice(i, 1)),
    toggle: (i: number) => update((d) => void ((list(d)[i] as { _collapsed?: boolean })._collapsed = !isCollapsed(list(d)[i]))),
    /** lipat (true) atau buka (false) semua item */
    collapseAll: (collapsed: boolean) => update((d) => void list(d).forEach((x) => ((x as { _collapsed?: boolean })._collapsed = collapsed))),
  };
}
