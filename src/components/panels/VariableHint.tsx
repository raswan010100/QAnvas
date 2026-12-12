"use client";
import { useEditor } from "@/stores/editor";

/** Memasukkan teks ke input/textarea dengan cara yang tetap memicu onChange React. */
function insertInto(el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, el.value.slice(0, start) + text + el.value.slice(end));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.focus();
  el.setSelectionRange(start + text.length, start + text.length);
}

/**
 * Chip {{variabel}} dari run terakhir. Klik untuk menyisipkan ke isian yang terakhir difokus
 * (getField memberi elemen itu).
 */
export function VariableHint({ getField }: { getField: () => HTMLInputElement | HTMLTextAreaElement | null }) {
  const vars = useEditor((s) => s.vars);
  const log = useEditor((s) => s.log);
  const names = Object.keys(vars);

  function insert(name: string) {
    const el = getField();
    if (!el || !document.body.contains(el)) return log("warn", "Klik dulu kolom yang ingin diisi, lalu klik nama variabel.");
    insertInto(el, `{{${name}}}`);
  }

  return (
    <div className="mt-4 border-t border-dashed border-line pt-2.5 text-xs text-muted">
      {names.length ? (
        <>
          Variabel dari run terakhir (klik untuk menyisipkan ke kolom yang sedang aktif):
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {names.map((n) => (
              <button
                key={n}
                type="button"
                title={vars[n].preview}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(n)}
                className="min-h-7 rounded-full border border-line bg-panel px-2 font-mono text-xs text-accent hover:border-accent"
              >
                {`{{${n}}}`}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          Tulis <code className="font-mono">{"{{nama_variabel}}"}</code> di kolom mana pun untuk memakai nilai yang diambil kartu sebelumnya. Daftar
          variabel muncul di sini setelah workflow dijalankan.
        </>
      )}
    </div>
  );
}
