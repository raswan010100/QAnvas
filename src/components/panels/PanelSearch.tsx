"use client";
// Cari di dalam kartu yang sedang dibuka di panel kanan: label, petunjuk, dan isi kolom
// (nama variabel, query, URL, pilihan dropdown, …). Bekerja untuk semua kartu tanpa mengubah form-nya:
// teks ditandai dengan CSS Custom Highlight API, kolom isian diberi garis tepi.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

type Hit = { range: Range; el: HTMLElement } | { field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement; el: HTMLElement };

const HIT = "qa-search";
const CURRENT = "qa-search-current";

/** Teks yang terlihat di kolom isian (untuk dropdown: pilihan yang sedang terpilih). */
function fieldText(f: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  if (f instanceof HTMLSelectElement) return f.selectedOptions[0]?.text ?? "";
  if (f instanceof HTMLInputElement && /^(checkbox|radio|file|hidden|button|submit|password)$/.test(f.type)) return "";
  return f.value;
}

function findHits(root: HTMLElement, query: string): Hit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: { hit: Hit; order: Node }[] = [];
  // teks biasa (label, petunjuk, judul, isi tabel bantuan)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const p = n.parentElement;
      if (!p || p.closest("[data-panel-search]") || /^(SCRIPT|STYLE|OPTION|TEXTAREA)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
      return n.nodeValue?.toLowerCase().includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.nodeValue!.toLowerCase();
    for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + q.length)) {
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + q.length);
      hits.push({ hit: { range, el: n.parentElement! }, order: n });
    }
  }
  // isi kolom (nilai input tidak ada di pohon teks)
  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select").forEach((f) => {
    if (f.closest("[data-panel-search]")) return;
    if (fieldText(f).toLowerCase().includes(q)) hits.push({ hit: { field: f, el: f }, order: f });
  });
  // urutkan sesuai posisi di panel (atas ke bawah)
  hits.sort((a, b) => (a.order === b.order ? 0 : a.order.compareDocumentPosition(b.order) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return hits.map((h) => h.hit);
}

/** Buka bagian yang terlipat (<details> dan item yang dilipat) supaya hasil di dalamnya terlihat. */
function reveal(el: HTMLElement) {
  for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
  for (let c = el.closest<HTMLElement>("[data-item-collapsed]"); c; c = c.parentElement?.closest<HTMLElement>("[data-item-collapsed]") ?? null) {
    c.dispatchEvent(new CustomEvent("qa-expand"));
  }
}

/** Buka lalu gulir ke hasil (setelah item yang dibuka selesai tampil). */
function showHit(el: HTMLElement, smooth: boolean) {
  reveal(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" })));
}

export function PanelSearch({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const marked = useRef<HTMLElement[]>([]);
  const supported = typeof CSS !== "undefined" && "highlights" in CSS;

  const clearMarks = useCallback(() => {
    if (supported) {
      CSS.highlights.delete(HIT);
      CSS.highlights.delete(CURRENT);
    }
    marked.current.forEach((el) => el.removeAttribute("data-search-hit"));
    marked.current = [];
  }, [supported]);

  // cari ulang saat kata kunci berubah, dan saat isi kartu berubah (mengetik, tambah item, buka bagian)
  useEffect(() => {
    const root = target.current;
    if (!root) return;
    let timer = 0;
    const run = () => {
      const next = findHits(root, query);
      setHits(next);
      setIndex((i) => (next.length ? Math.min(i, next.length - 1) : 0));
    };
    run();
    if (!query.trim()) return;
    const obs = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run, 150);
    });
    obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["value", "open"] });
    root.addEventListener("input", run);
    return () => {
      obs.disconnect();
      root.removeEventListener("input", run);
      window.clearTimeout(timer);
    };
  }, [query, target]);

  // tandai semua hasil; hasil yang aktif diberi warna lain
  useEffect(() => {
    clearMarks();
    hits.forEach((h, i) => {
      if ("field" in h) {
        h.field.setAttribute("data-search-hit", i === index ? "current" : "yes");
        marked.current.push(h.field);
      }
    });
    if (supported) {
      const ranges = hits.filter((h): h is Extract<Hit, { range: Range }> => "range" in h);
      CSS.highlights.set(HIT, new Highlight(...ranges.map((h) => h.range)));
      const cur = hits[index];
      if (cur && "range" in cur) CSS.highlights.set(CURRENT, new Highlight(cur.range));
    }
    return clearMarks;
  }, [hits, index, clearMarks, supported]);

  function go(step: number) {
    if (!hits.length) return;
    const next = (index + step + hits.length) % hits.length;
    setIndex(next);
    showHit(hits[next].el, true);
  }

  // hasil pertama langsung terlihat setelah kata kunci berubah (menunggu hasil pencarian yang baru)
  const showFirst = useRef(false);
  useEffect(() => {
    showFirst.current = true;
  }, [query]);
  useEffect(() => {
    if (!showFirst.current || !hits.length) return;
    showFirst.current = false;
    showHit(hits[0].el, false);
  }, [hits]);

  return (
    <div data-panel-search className="sticky -top-4 z-10 -mx-4 -mt-1 mb-3 border-b border-line bg-panel px-4 pb-2.5 pt-1">
      <div className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 focus-within:border-accent">
        <Search className="size-4 flex-none text-muted" />
        <input
          ref={input}
          type="search"
          value={query}
          placeholder="Cari di kartu ini (variabel, kolom, isian…)"
          aria-label="Cari di kartu ini"
          className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              go(e.shiftKey ? -1 : 1);
            } else if (e.key === "Escape") {
              setQuery("");
            }
          }}
        />
        {query && (
          <>
            <span className="flex-none text-xs tabular-nums text-muted" aria-live="polite">
              {hits.length ? `${index + 1}/${hits.length}` : "0 hasil"}
            </span>
            <button type="button" onClick={() => go(-1)} disabled={!hits.length} className="grid size-6 place-items-center rounded text-muted hover:text-ink disabled:opacity-40" aria-label="Hasil sebelumnya" title="Sebelumnya (Shift + Enter)">
              <ChevronUp className="size-4" />
            </button>
            <button type="button" onClick={() => go(1)} disabled={!hits.length} className="grid size-6 place-items-center rounded text-muted hover:text-ink disabled:opacity-40" aria-label="Hasil berikutnya" title="Berikutnya (Enter)">
              <ChevronDown className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
              className="grid size-6 place-items-center rounded text-muted hover:text-ink"
              aria-label="Hapus pencarian"
            >
              <X className="size-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
