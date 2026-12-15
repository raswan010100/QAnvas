"use client";
import { useEditor } from "@/stores/editor";
import { BUILTIN_VARS } from "@/shared/wfvars";
import { openLibrary } from "@/components/editor/LibraryDialog";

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
  const wfVars = useEditor((s) => s.workflow.vars);
  const log = useEditor((s) => s.log);
  const workflowNames = (wfVars ?? []).map((v) => v.name).filter(Boolean);
  const runNames = Object.keys(vars).filter((n) => !workflowNames.includes(n));

  function insert(name: string) {
    const el = getField();
    if (!el || !document.body.contains(el)) return log("warn", "Klik dulu kolom yang ingin diisi, lalu klik nama variabel.");
    insertInto(el, `{{${name}}}`);
  }

  const chips = (items: { name: string; title: string }[], muted = false) => (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {items.map(({ name, title }) => (
        <button
          key={name}
          type="button"
          title={title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert(name)}
          className={`min-h-7 rounded-full border border-line bg-panel px-2 font-mono text-xs hover:border-accent ${muted ? "text-muted" : "text-accent"}`}
        >
          {`{{${name}}}`}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mt-4 space-y-2 border-t border-dashed border-line pt-2.5 text-xs text-muted">
      <p>
        Klik variabel untuk menyisipkannya ke kolom yang sedang aktif. Format boleh ditambahkan, misal{" "}
        <code className="font-mono">{"{{hari_ini|tanggal:YYYYMMDD}}"}</code>.
      </p>
      {workflowNames.length > 0 && (
        <div>
          Variabel workflow:
          {chips((wfVars ?? []).filter((v) => v.name).map((v) => ({ name: v.name, title: v.secret ? "rahasia" : v.value })))}
        </div>
      )}
      {runNames.length > 0 && (
        <div>
          Dari run terakhir:
          {chips(runNames.map((n) => ({ name: n, title: vars[n].preview })))}
        </div>
      )}
      <button type="button" onClick={openLibrary} className="font-medium text-accent hover:underline">
        Lihat penjelasan semua nilai dan format di Pustaka →
      </button>
      <div>
        Bawaan:
        {chips(BUILTIN_VARS.map((b) => ({ name: b.name, title: `${b.desc}, misal ${b.example}` })), true)}
      </div>
    </div>
  );
}
