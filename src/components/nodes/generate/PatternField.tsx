"use client";
import { Fragment, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { FORMAT_FILTERS, FORMAT_GROUPS } from "@/shared/format";
import { PATTERN_TOKENS, parsePattern, samplePattern } from "@/shared/pattern";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { useTableVars } from "./vars";

/**
 * Isian teks dengan {{ }}: input + contoh hasil langsung + daftar isi {{ }} yang bisa diklik.
 * Dipakai kolom "Teks / pola" di Generate File (perRow: {{urut}} dan {{acak:N}} berbeda per baris)
 * dan kartu Set Variabel.
 */
export function PatternField({
  value,
  columns,
  onChange,
  label = "Isi (teks dan {{ }})",
  perRow = true,
}: {
  value: string;
  columns: string[];
  onChange: (v: string) => void;
  label?: string;
  perRow?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const tables = useTableVars();
  const [seed, setSeed] = useState(0); // naikkan untuk mengacak ulang contoh
  // daftar kolom dijadikan teks supaya contoh tidak berubah setiap kali form dirender ulang
  const columnsKey = columns.join("\u0000");
  const { tokens, errors } = useMemo(() => parsePattern(value, columnsKey ? columnsKey.split("\u0000") : []), [value, columnsKey]);
  const hasTokens = tokens.some((t) => t.type !== "text");
  const samples = useMemo(
    () => (errors.length || !hasTokens ? [] : (perRow ? [0, 1] : [0]).map((row) => samplePattern(tokens, row))),
    // seed sengaja ikut: tombol "acak ulang" menaikkannya untuk membuat contoh baru
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tokens, errors, hasTokens, perRow, seed],
  );
  const above = [...new Set(columns.filter(Boolean))];

  function insert(text: string) {
    const el = input.current;
    let start = el?.selectionStart ?? value.length;
    let end = el?.selectionEnd ?? start;
    // format (|pad:14) masuk ke dalam {{ }}: kalau kursor tepat setelah "}}", sisipkan sebelum kurung itu
    if (text.startsWith("|") && start === end && value.slice(start - 2, start) === "}}") start = end = start - 2;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + text.length, start + text.length);
    });
  }

  const chip = (token: string) => (
    <button key={token} type="button" onClick={() => insert(token)} className="rounded bg-accent/10 px-1 font-mono text-accent hover:bg-accent/20" title={`Sisipkan ${token}`}>
      {token}
    </button>
  );

  return (
    <>
      <ItemField label={label}>
        <Input ref={input} mono value={value} placeholder="misal L00003{{acak:13}}" onChange={(e) => onChange(e.target.value)} />
      </ItemField>

      {(errors.length > 0 || samples.length > 0) && (
        <div className="rounded-lg bg-panel px-2.5 py-1.5 text-xs">
          {errors.length ? (
            <span className="text-danger">{errors[0]}</span>
          ) : (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-muted">Contoh hasil{perRow ? " (baris 1 dan 2)" : ""}:</span>
                {samples.map((s, i) => <code key={i} className="block truncate font-mono text-ink" title={s}>{s}</code>)}
              </div>
              <button type="button" onClick={() => setSeed(seed + 1)} className="text-muted hover:text-accent" title="Acak ulang contoh" aria-label="Acak ulang contoh">
                <RefreshCw className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {(above.length > 0 || tables.length > 0) && (
        <div className="space-y-1 text-xs">
          {above.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-muted">Kolom di atas:</span>
              {above.map((c) => chip(`{{${c}}}`))}
            </div>
          )}
          {tables.map((t) => (
            <div key={t.name} className="flex flex-wrap items-center gap-1">
              <span className="text-muted">{perRow ? `Per baris dari {{${t.name}}}:` : `Dari {{${t.name}}}:`}</span>
              {[...new Set(t.columns)].slice(0, 40).map((c) => chip(`{{${t.name}.${c}}}`))}
            </div>
          ))}
        </div>
      )}

      <details className="overflow-hidden rounded-lg border border-line text-xs">
        <summary className="cursor-pointer bg-panel px-2.5 py-1.5 font-medium text-muted">Isi {"{{ }}"} yang bisa dipakai (klik untuk menyisipkan)</summary>
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="border-y border-line bg-panel/60 text-left text-[11px] text-muted">
              <th className="w-[38%] px-2.5 py-1 font-medium">Tulis</th>
              <th className="px-2 py-1 font-medium">Hasil</th>
            </tr>
          </thead>
          <tbody>
            {PATTERN_TOKENS.map((t) => (
              <tr key={t.token} className="border-b border-line align-top last:border-0">
                <td className="break-words px-2.5 py-1.5">
                  {t.insert ? (
                    <button type="button" onClick={() => insert(t.insert)} className="rounded bg-accent/10 px-1 text-left font-mono text-accent hover:bg-accent/20" title={`Sisipkan ${t.insert}`}>
                      {t.token}
                    </button>
                  ) : (
                    <span className="px-1 font-mono text-ink">{t.token}</span>
                  )}
                </td>
                <td className="px-2 py-1.5">
                  {t.desc}
                  <span className="mt-0.5 block break-all font-mono text-muted">{t.example[0]} → {t.example[1]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-line bg-panel px-2.5 py-1.5 text-muted">
          N = jumlah karakter (1–100). Contoh gabungan: <code className="font-mono text-ink">{"L{{urut:5}}{{alnum:13}}"}</code>.{" "}
          {perRow ? "Pembuat nilai dan kolom dibaca per baris; variabel biasa sama di setiap baris." : "Pembuat nilai dibuat sekali saat kartu berjalan."}
        </div>
        <details className="border-t border-line">
          <summary className="cursor-pointer px-2.5 py-1.5 text-muted">
            <b className="font-semibold text-ink">Format</b> ({FORMAT_FILTERS.length}): tulis di dalam {"{{ }}"} setelah <code className="font-mono text-ink">|</code>, misal{" "}
            <code className="font-mono text-ink">{"{{nasabah.saldo|desimal:2|pad:14}}"}</code>
          </summary>
          <table className="w-full">
            <tbody>
              {FORMAT_GROUPS.map((g) => (
                <Fragment key={g.id}>
                  <tr className="border-t border-line bg-panel">
                    <th colSpan={2} className="px-2.5 py-1 text-left text-[11px] font-semibold uppercase tracking-wide text-muted">{g.label}</th>
                  </tr>
                  {FORMAT_FILTERS.filter((x) => x.group === g.id).map((x) => {
                    const ins = `|${x.name}${x.initial ? `:${x.initial}` : ""}`;
                    return (
                      <tr key={x.name} className="border-t border-line align-top">
                        <td className="break-words px-2.5 py-1.5">
                          <button type="button" onClick={() => insert(ins)} className="rounded bg-accent/10 px-1 text-left font-mono text-accent hover:bg-accent/20" title={`Sisipkan ${ins} ke {{ }} di depan kursor`}>
                            |{x.name}{x.arg ? `:${x.arg.optional ? "[" : ""}${x.arg.placeholder}${x.arg.optional ? "]" : ""}` : ""}
                          </button>
                        </td>
                        <td className="px-2 py-1.5">
                          {x.desc}
                          <span className="mt-0.5 block break-all font-mono text-muted">{`{{${x.example[0] || "kosong"}|${x.example[1]}}}`} → {x.example[2]}</span>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </details>
      </details>
    </>
  );
}
