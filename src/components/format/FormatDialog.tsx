"use client";
// Jendela "Format nilai": pilih format dari katalog berkelompok, susun urutannya, lihat contoh
// sebelum → sesudah. Dipakai di Generate File (per kolom), Baca File (per nilai), Verify (kiri/kanan).
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import {
  FORMAT_FILTERS, FORMAT_GROUPS, applyFormat, checkStep, describeSteps, filterDef, formatSteps,
  type FormatStep, type ValueFormat,
} from "@/shared/format";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Hasil format satu contoh, atau pesan kesalahannya. */
function tryFormat(raw: string, steps: FormatStep[]): { out?: string; error?: string } {
  try {
    return { out: String(applyFormat(raw, steps) ?? "") };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function FormatDialog({ open, title, value, samples, onSave, onClose }: {
  open: boolean;
  title: string;
  value: ValueFormat | undefined;
  /** contoh nilai awal (dari run terakhir kalau ada) */
  samples: string[];
  onSave: (fmt: ValueFormat | undefined) => void;
  onClose: () => void;
}) {
  const [steps, setSteps] = useState<FormatStep[]>(() => formatSteps(value));
  const [examples, setExamples] = useState(samples.length ? samples.join("\n") : "75000");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const catalog = useMemo(
    () =>
      FORMAT_GROUPS.map((g) => ({
        ...g,
        items: FORMAT_FILTERS.filter((f) => f.group === g.id && (!q || `${f.name} ${f.label} ${f.desc}`.toLowerCase().includes(q))),
      })).filter((g) => g.items.length),
    [q],
  );

  const problems = steps.map(checkStep);
  const valid = problems.every((p) => !p);
  const usable = steps.filter((_, i) => !problems[i]);
  const lines = examples.split("\n").slice(0, 10);

  const add = (name: string) => setSteps((s) => [...s, { name, arg: filterDef(name)?.initial ?? null }]);
  const edit = (i: number, arg: string) => setSteps((s) => s.map((x, k) => (k === i ? { ...x, arg } : x)));
  const remove = (i: number) => setSteps((s) => s.filter((_, k) => k !== i));
  const move = (i: number, d: -1 | 1) =>
    setSteps((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const n = [...s];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title={title}
      footer={
        <>
          {steps.length > 0 && <Button variant="danger" className="mr-auto" onClick={() => setSteps([])}>Kosongkan</Button>}
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" disabled={!valid} onClick={() => onSave(steps.length ? { steps } : undefined)}>Simpan</Button>
        </>
      }
    >
      <div className="grid min-h-0 gap-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        {/* katalog */}
        <div className="flex min-h-0 flex-col rounded-lg border border-line">
          <div className="relative border-b border-line p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input className="pl-8" value={query} placeholder="Cari format, misal tanggal" onChange={(e) => setQuery(e.target.value)} aria-label="Cari format" />
          </div>
          <div className="max-h-[52vh] min-h-0 overflow-auto p-1.5">
            {catalog.map((g) => (
              <section key={g.id} className="mb-1.5">
                <h3 className="px-1.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{g.label}</h3>
                {g.items.map((f) => (
                  <button
                    key={f.name}
                    type="button"
                    onClick={() => add(f.name)}
                    title={f.desc}
                    className="group flex w-full items-start gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-canvas"
                  >
                    <Plus className="mt-0.5 size-3.5 flex-none text-muted group-hover:text-accent" />
                    <span className="min-w-0">
                      <span className="block text-[13px]">{f.label}</span>
                      <span className="block truncate font-mono text-[11px] text-muted">
                        {f.example[0] || "(kosong)"} → {f.example[2]}
                      </span>
                    </span>
                  </button>
                ))}
              </section>
            ))}
            {!catalog.length && <p className="p-2 text-[12.5px] text-muted">Tidak ada format yang cocok.</p>}
          </div>
        </div>

        {/* langkah + contoh */}
        <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-auto">
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-[12px] font-medium text-muted">
              <span>Langkah format (dijalankan berurutan dari atas)</span>
              {usable.length > 0 && <code className="truncate font-mono text-[11px] text-accent" title="Penulisan yang sama di dalam {{ }}">{describeSteps(usable)}</code>}
            </div>
            {steps.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line p-3 text-[12.5px] text-muted">
                Belum ada langkah. Klik format di kiri untuk menambahkan, misalnya <b>Desimal tersirat</b> lalu <b>Panjang tetap, nol di kiri</b>.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {steps.map((s, i) => {
                  const def = filterDef(s.name)!;
                  return (
                    <li key={i} className={cn("rounded-lg border bg-canvas px-2.5 py-1.5", problems[i] ? "border-danger" : "border-line")}>
                      <div className="flex items-center gap-2">
                        <span className="w-4 flex-none text-[11px] text-muted">{i + 1}.</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium" title={def.desc}>{def.label}</span>
                        {def.arg && (
                          <Input
                            mono
                            className="h-8 w-36"
                            value={s.arg ?? ""}
                            placeholder={def.arg.optional ? `${def.arg.placeholder} (opsional)` : def.arg.placeholder}
                            aria-label={`${def.label}: ${def.arg.label}`}
                            onChange={(e) => edit(i, e.target.value)}
                          />
                        )}
                        <span className="flex flex-none">
                          <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-7 place-items-center rounded text-muted hover:bg-panel disabled:opacity-30" aria-label="Naikkan"><ArrowUp className="size-3.5" /></button>
                          <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} className="grid size-7 place-items-center rounded text-muted hover:bg-panel disabled:opacity-30" aria-label="Turunkan"><ArrowDown className="size-3.5" /></button>
                          <button type="button" onClick={() => remove(i)} className="grid size-7 place-items-center rounded text-muted hover:bg-panel hover:text-danger" aria-label="Hapus langkah"><X className="size-3.5" /></button>
                        </span>
                      </div>
                      <p className={cn("pl-6 text-[11.5px]", problems[i] ? "text-danger" : "text-muted")}>{problems[i] ?? `${def.desc}${def.arg ? ` · ${def.arg.label}` : ""}`}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
            <label className="block">
              <span className="mb-0.5 block text-[12px] font-medium text-muted">Contoh nilai (satu per baris)</span>
              <Textarea mono className="min-h-28" value={examples} onChange={(e) => setExamples(e.target.value)} />
            </label>
            <div className="min-w-0">
              <span className="mb-0.5 block text-[12px] font-medium text-muted">Hasil</span>
              <div className="overflow-hidden rounded-lg border border-line text-[12px]">
                {lines.map((raw, i) => {
                  const r = tryFormat(raw, usable);
                  return (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)] items-start gap-2 border-t border-line px-2.5 py-1.5 font-mono first:border-t-0">
                      <span className="truncate">{raw || <i className="font-sans text-muted">(kosong)</i>}</span>
                      <span className="text-muted">→</span>
                      {r.error ? (
                        <span className="font-sans text-danger">{r.error}</span>
                      ) : (
                        <span className="whitespace-pre break-all rounded bg-canvas px-1">{r.out === "" ? " " : r.out}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
