"use client";
// Tampilan perbedaan dua versi skenario: kanvas kecil yang menandai kartu & sambungan yang berubah,
// lalu setiap nilai yang berbeda (XPath, field, query, kolom, …) sebagai "sebelum → sesudah".
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Loader2, Minus, Plus, Maximize, Undo2 } from "lucide-react";
import type { RevertOp } from "@/shared/repo-revert";
import { NODE_METAS } from "@/components/nodes/metas";
import { NODE_HEIGHT, NODE_WIDTH, PORT_Y, wirePath } from "@/components/canvas/geometry";
import { diffDocuments, TYPE_LABELS, type DiffStatus, type FieldChange, type NodeDiff, type RepoDocument } from "@/shared/repo-content";
import { cn } from "@/lib/utils";
import type { NodeType } from "@/shared/types";

const STATUS: Record<DiffStatus, { label: string; card: string; badge: string }> = {
  added: { label: "baru", card: "border-success ring-[3px] ring-success/20", badge: "bg-success text-white" },
  removed: { label: "dihapus", card: "border-danger border-dashed opacity-70", badge: "bg-danger text-white" },
  changed: { label: "diubah", card: "border-warning ring-[3px] ring-warning/25", badge: "bg-warning text-ink" },
  moved: { label: "digeser", card: "border-accent/60 border-dashed", badge: "bg-accent/15 text-accent" },
  same: { label: "sama", card: "border-line opacity-55", badge: "" },
};

const EMPTY = (doc: RepoDocument): RepoDocument => ({ ...doc, nodes: [], edges: [], vars: [], profiles: [] });

/** Tombol "Kembalikan ke versi resmi" untuk satu perubahan (hanya bila onRevert diberikan). */
type Revert = ((op: RevertOp) => void) | undefined;

function RevertButton({ op, onRevert, busy, label = "Kembalikan", title }: { op: RevertOp; onRevert: Revert; busy: string | null; label?: string; title?: string }) {
  if (!onRevert) return null;
  const key = JSON.stringify(op);
  return (
    <button
      type="button"
      data-revert={op.kind}
      disabled={!!busy}
      onClick={(e) => {
        e.stopPropagation();
        onRevert(op);
      }}
      title={title ?? "Kembalikan ke isi versi resmi"}
      className="inline-flex flex-none items-center gap-1 rounded-md border border-line bg-panel px-1.5 py-0.5 text-[11.5px] font-medium text-ink hover:border-accent hover:text-accent disabled:opacity-50"
    >
      {busy === key ? <Loader2 className="size-3 animate-spin" /> : <Undo2 className="size-3" />}
      {label}
    </button>
  );
}

export function DiffView({ before, after, beforeLabel, afterLabel, onRevert, busy = null }: {
  /** versi pembanding (resmi); null = belum ada */
  before: RepoDocument | null;
  /** versi yang dibandingkan; null = skenario dihapus */
  after: RepoDocument | null;
  beforeLabel: string;
  afterLabel: string;
  /** kembalikan satu perubahan di versi "after" ke isi versi "before" (hanya untuk workflow di laptop ini) */
  onRevert?: (op: RevertOp) => void;
  /** perubahan yang sedang dikembalikan (JSON op) */
  busy?: string | null;
}) {
  const diff = useMemo(() => (after ? diffDocuments(before, after) : diffDocuments(before, EMPTY(before!))), [before, after]);
  const [selected, setSelected] = useState<string | null>(null);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const c = diff.counts;

  const changedNodes = diff.nodes.filter((n) => n.status !== "same" && (n.status !== "moved" || !onlyChanged));
  const listed = selected ? diff.nodes.filter((n) => n.id === selected) : onlyChanged ? changedNodes : diff.nodes;
  const nameOf = (id: string) => diff.nodes.find((n) => n.id === id)?.name ?? id;
  const edgeChanges = diff.edges.filter((e) => e.status !== "same");

  const chips = [
    c.added && { text: `+${c.added} kartu`, cls: "bg-success/15 text-success" },
    c.removed && { text: `−${c.removed} kartu`, cls: "bg-danger/12 text-danger" },
    c.changed && { text: `${c.changed} kartu diubah`, cls: "bg-warning/25 text-[#8a6500] dark:text-warning" },
    c.moved && { text: `${c.moved} kartu digeser`, cls: "bg-accent/12 text-accent" },
    c.edgesAdded && { text: `+${c.edgesAdded} sambungan`, cls: "bg-success/15 text-success" },
    c.edgesRemoved && { text: `−${c.edgesRemoved} sambungan`, cls: "bg-danger/12 text-danger" },
    c.vars && { text: `${c.vars} variabel workflow`, cls: "bg-warning/25 text-[#8a6500] dark:text-warning" },
  ].filter(Boolean) as { text: string; cls: string }[];

  return (
    <div className="flex min-h-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-danger/25 ring-1 ring-danger/50" />{beforeLabel}</span>
        <span className="text-muted">→</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-success/25 ring-1 ring-success/50" />{afterLabel}</span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          {diff.same && !c.moved ? <span className="rounded-full bg-line/70 px-2 py-0.5 text-muted">Tidak ada perbedaan</span> : null}
          {diff.same && c.moved ? <span className="rounded-full bg-line/70 px-2 py-0.5 text-muted">Isi sama, hanya posisi kartu</span> : null}
          {chips.map((x) => <span key={x.text} className={`rounded-full px-2 py-0.5 font-medium ${x.cls}`}>{x.text}</span>)}
          {c.moved > 0 && (
            <RevertButton op={{ kind: "positions" }} onRevert={onRevert} busy={busy} label="Kembalikan semua posisi" title="Kembalikan posisi semua kartu yang digeser ke posisi versi resmi" />
          )}
        </span>
      </div>

      <MiniCanvas diff={diff} selected={selected} onSelect={(id) => setSelected((s) => (s === id ? null : id))} />

      <div className="flex items-center gap-3 text-[12.5px]">
        {selected ? (
          <button type="button" className="font-medium text-accent hover:underline" onClick={() => setSelected(null)}>← Semua perubahan</button>
        ) : (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted">
            <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
            Hanya yang berubah
          </label>
        )}
        <span className="text-muted">Klik kartu di atas untuk melihat isinya saja.</span>
      </div>

      <div className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1 pb-1">
        {!selected && diff.name && (
          <Section title="Nama workflow">
            <FieldTable fields={[{ path: "name", label: "nama", before: diff.name.before, after: diff.name.after }]} opOf={() => ({ kind: "name" })} onRevert={onRevert} busy={busy} />
          </Section>
        )}
        {!selected && diff.profiles && (
          <Section title="Profil lingkungan">
            <FieldTable
              fields={[{ path: "profiles", label: "profil", before: diff.profiles.before.join(", "), after: diff.profiles.after.join(", ") }]}
              opOf={() => ({ kind: "profiles" })}
              onRevert={onRevert}
              busy={busy}
            />
          </Section>
        )}
        {listed.map((n) => <NodeSection key={n.id} n={n} focus={selected === n.id} onPick={() => setSelected(n.id)} onRevert={onRevert} busy={busy} />)}
        {!selected && edgeChanges.length > 0 && (
          <Section title="Sambungan">
            <ul className="flex flex-col gap-1 text-[12.5px]">
              {edgeChanges.map((e) => (
                <li key={`${e.from}>${e.to}:${e.status}`} className={cn("flex items-center gap-2 rounded-md px-2 py-1", e.status === "added" ? "bg-success/10" : "bg-danger/10")}>
                  <span className="flex-1">
                    <b className={e.status === "added" ? "text-success" : "text-danger"}>{e.status === "added" ? "+ ditambah" : "− dihapus"}</b>{" "}
                    “{nameOf(e.from)}” → “{nameOf(e.to)}”
                  </span>
                  <RevertButton op={{ kind: "edge", from: e.from, to: e.to }} onRevert={onRevert} busy={busy} />
                </li>
              ))}
            </ul>
          </Section>
        )}
        {selected && (
          <Section title="Sambungan kartu ini">
            <ul className="flex flex-col gap-1 text-[12.5px]">
              {diff.edges.filter((e) => e.from === selected || e.to === selected).map((e) => (
                <li key={`${e.from}>${e.to}:${e.status}`} className={cn("flex items-center gap-2 rounded-md px-2 py-1", e.status === "added" ? "bg-success/10" : e.status === "removed" ? "bg-danger/10" : "")}>
                  <span className="flex-1">
                    {e.status !== "same" && <b className={e.status === "added" ? "text-success" : "text-danger"}>{e.status === "added" ? "+ " : "− "}</b>}
                    “{nameOf(e.from)}” → “{nameOf(e.to)}”
                  </span>
                  {e.status !== "same" && <RevertButton op={{ kind: "edge", from: e.from, to: e.to }} onRevert={onRevert} busy={busy} />}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {!selected && diff.vars.length > 0 && (
          <Section title="Variabel workflow">
            <FieldTable fields={diff.vars} beforeLabel={beforeLabel} afterLabel={afterLabel} opOf={(f) => ({ kind: "var", name: f.path.slice("vars.".length) })} onRevert={onRevert} busy={busy} />
          </Section>
        )}
        {!listed.length && !edgeChanges.length && !diff.vars.length && !diff.name && !diff.profiles && (
          <p className="py-6 text-center text-[13px] text-muted">Isi kedua versi sama.</p>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line px-3 py-2">
      <h3 className="mb-1.5 text-[13px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function NodeSection({ n, focus, onPick, onRevert, busy }: { n: NodeDiff; focus: boolean; onPick: () => void; onRevert: Revert; busy: string | null }) {
  const meta = NODE_METAS[n.type as NodeType];
  const st = STATUS[n.status];
  const pos = (p?: { x: number; y: number }) => (p ? `(${p.x}, ${p.y})` : "");
  return (
    <Section
      title={
        <div role="button" tabIndex={focus ? -1 : 0} onClick={focus ? undefined : onPick} onKeyDown={(e) => !focus && e.key === "Enter" && onPick()} className={cn("flex w-full flex-wrap items-center gap-2 text-left", !focus && "cursor-pointer")}>
          {meta && <span className="grid size-5 place-items-center rounded-md text-white" style={{ background: meta.color }}><meta.icon className="size-3" /></span>}
          <span>{TYPE_LABELS[n.type] ?? n.type} “{n.name}”</span>
          {st.badge && <span className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${st.badge}`}>{st.label}{n.status === "changed" ? ` · ${n.fields.length} nilai` : ""}</span>}
          {n.moved && n.status !== "moved" && <span className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${STATUS.moved.badge}`}>digeser</span>}
          <span className="ml-auto flex gap-1.5">
            {n.moved && <RevertButton op={{ kind: "position", nodeId: n.id }} onRevert={onRevert} busy={busy} label="Kembalikan posisi" title="Pindahkan kartu ke posisi versi resmi" />}
            {n.status === "changed" && <RevertButton op={{ kind: "node", nodeId: n.id }} onRevert={onRevert} busy={busy} label="Kembalikan kartu" title="Kembalikan seluruh isi dan posisi kartu ke versi resmi (password tetap)" />}
            {n.status === "added" && <RevertButton op={{ kind: "node", nodeId: n.id }} onRevert={onRevert} busy={busy} label="Buang kartu" title="Kartu ini tidak ada di versi resmi: hapus beserta sambungannya" />}
            {n.status === "removed" && <RevertButton op={{ kind: "node", nodeId: n.id }} onRevert={onRevert} busy={busy} label="Pulihkan kartu" title="Tambahkan lagi kartu ini seperti di versi resmi, beserta sambungannya" />}
          </span>
        </div>
      }
    >
      {n.status === "same" && <p className="text-[12.5px] text-muted">Tidak ada perubahan.</p>}
      {n.status === "moved" && <p className="text-[12.5px] text-muted">Isinya sama, hanya posisinya digeser {pos(n.before?.position)} → {pos(n.after?.position)}.</p>}
      {n.fields.length > 0 && (
        <FieldTable fields={n.fields} opOf={n.status === "changed" ? (f) => ({ kind: "field", nodeId: n.id, path: f.path }) : undefined} onRevert={onRevert} busy={busy} />
      )}
    </Section>
  );
}

/** Bagian yang berbeda di tengah dua teks (awal & akhir yang sama tidak disorot). */
function splitDiff(a: string, b: string) {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return { pre: a.slice(0, s), a: a.slice(s, a.length - e), b: b.slice(s, b.length - e), post: a.slice(a.length - e) };
}

function FieldTable({ fields, beforeLabel = "Sebelum", afterLabel = "Sesudah", opOf, onRevert, busy = null }: {
  fields: FieldChange[];
  beforeLabel?: string;
  afterLabel?: string;
  opOf?: (f: FieldChange) => RevertOp;
  onRevert?: Revert;
  busy?: string | null;
}) {
  const withRevert = !!(opOf && onRevert);
  // item daftar yang seluruhnya baru / hilang: satu tombol di baris pertamanya saja
  const itemOf = (f: FieldChange) => f.path.match(/^(.*\.(?:lama)?\d+)\./)?.[1];
  const shownItem = new Set<string>();
  return (
    <div className={cn("grid gap-x-2 gap-y-1 text-[12.5px]", withRevert ? "grid-cols-[minmax(140px,0.8fr)_1fr_1fr_auto]" : "grid-cols-[minmax(140px,0.8fr)_1fr_1fr]")}>
      <span className="text-[11px] font-medium text-muted">Nilai</span>
      <span className="truncate text-[11px] font-medium text-muted" title={beforeLabel}>{beforeLabel}</span>
      <span className="truncate text-[11px] font-medium text-muted" title={afterLabel}>{afterLabel}</span>
      {withRevert && <span />}
      {fields.map((f) => {
        const both = f.before !== undefined && f.after !== undefined;
        const d = both ? splitDiff(f.before!, f.after!) : null;
        return (
          <div key={f.path} className="contents">
            <span className="break-words pt-1 text-muted">{f.label}</span>
            <Value side="before" value={f.before} parts={d && { pre: d.pre, mid: d.a, post: d.post }} />
            <Value side="after" value={f.after} parts={d && { pre: d.pre, mid: d.b, post: d.post }} />
            {withRevert && (() => {
              const item = itemOf(f);
              const whole = item && fields.filter((x) => itemOf(x) === item).every((x) => x.before === undefined || x.after === undefined);
              if (whole) {
                if (shownItem.has(item!)) return <span />;
                shownItem.add(item!);
                const added = f.before === undefined;
                return <span className="pt-0.5"><RevertButton op={opOf!(f)} onRevert={onRevert} busy={busy} label={added ? "Buang" : "Pulihkan"} title={added ? "Item ini tidak ada di versi resmi: hapus" : "Tambahkan lagi item ini seperti di versi resmi"} /></span>;
              }
              return <span className="pt-0.5"><RevertButton op={opOf!(f)} onRevert={onRevert} busy={busy} /></span>;
            })()}
          </div>
        );
      })}
    </div>
  );
}

function Value({ side, value, parts }: { side: "before" | "after"; value?: string; parts: { pre: string; mid: string; post: string } | null }) {
  if (value === undefined) return <span className="rounded-md px-2 py-1 italic text-muted">(tidak ada)</span>;
  const tone = side === "before" ? "bg-danger/8" : "bg-success/10";
  const mark = side === "before" ? "bg-danger/30 line-through decoration-danger/60" : "bg-success/35";
  return (
    <span className={`max-h-40 overflow-y-auto rounded-md px-2 py-1 font-mono text-[12px] break-all whitespace-pre-wrap ${tone}`}>
      {value === "" ? <i className="font-sans text-muted">(kosong)</i> : parts ? (
        <>
          {parts.pre}
          {parts.mid && <mark className={`rounded-sm text-inherit ${mark}`}>{parts.mid}</mark>}
          {parts.post}
        </>
      ) : value}
    </span>
  );
}

// ---------- kanvas kecil ----------

function MiniCanvas({ diff, selected, onSelect }: { diff: ReturnType<typeof diffDocuments>; selected: string | null; onSelect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 280 });
  const [view, setView] = useState<{ zoom: number; x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const pos = (n: NodeDiff) => (n.after ?? n.before)!.position;
  const bounds = useMemo(() => {
    const pts = diff.nodes.flatMap((n) => [pos(n), ...(n.moved && n.before ? [n.before.position] : [])]);
    if (!pts.length) return { x: 0, y: 0, w: 1, h: 1 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) + NODE_WIDTH - x, h: Math.max(...ys) + NODE_HEIGHT - y };
  }, [diff]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useMemo(() => {
    const pad = 28;
    const zoom = Math.min((size.w - pad * 2) / bounds.w, (size.h - pad * 2) / bounds.h, 1);
    return { zoom, x: (size.w - bounds.w * zoom) / 2 - bounds.x * zoom, y: (size.h - bounds.h * zoom) / 2 - bounds.y * zoom };
  }, [size, bounds]);
  const v = view ?? fit;

  // kartu yang dipilih dari daftar: geser supaya terlihat
  useEffect(() => {
    if (!selected) return;
    const n = diff.nodes.find((x) => x.id === selected);
    if (!n) return;
    const p = pos(n);
    const cur = view ?? fit;
    const sx = p.x * cur.zoom + cur.x, sy = p.y * cur.zoom + cur.y;
    if (sx < 0 || sy < 0 || sx + NODE_WIDTH * cur.zoom > size.w || sy + NODE_HEIGHT * cur.zoom > size.h) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- mengikuti pilihan dari daftar di bawah
      setView({ ...cur, x: size.w / 2 - (p.x + NODE_WIDTH / 2) * cur.zoom, y: size.h / 2 - (p.y + NODE_HEIGHT / 2) * cur.zoom });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const zoomBy = (k: number) => {
    const z = Math.min(1.5, Math.max(0.2, v.zoom * k));
    const cx = size.w / 2, cy = size.h / 2;
    setView({ zoom: z, x: cx - (cx - v.x) * (z / v.zoom), y: cy - (cy - v.y) * (z / v.zoom) });
  };
  // wheel/pinch zoom kanvas, sekaligus cegah browser men-zoom seluruh halaman.
  // React memasang onWheel sebagai passive (preventDefault diabaikan), jadi listener dipasang manual non-passive.
  const zoomRef = useRef(zoomBy);
  useEffect(() => {
    zoomRef.current = zoomBy;
  });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(e.deltaY < 0 ? 1.1 : 1 / 1.1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const byId = new Map(diff.nodes.map((n) => [n.id, n]));
  const edgePos = (id: string, side: "from" | "to", removed: boolean) => {
    const n = byId.get(id);
    if (!n) return null;
    const p = removed && n.before ? n.before.position : pos(n);
    return side === "from" ? { x: p.x + NODE_WIDTH, y: p.y + PORT_Y } : { x: p.x, y: p.y + PORT_Y };
  };

  return (
    <div
      ref={box}
      className="relative h-[min(320px,38vh)] min-h-48 flex-none cursor-grab touch-none overflow-hidden rounded-lg border border-line bg-canvas bg-[radial-gradient(circle,var(--color-line)_1px,transparent_1px)] [background-size:16px_16px] active:cursor-grabbing"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        drag.current = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) setView({ zoom: v.zoom, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y });
      }}
      onPointerUp={() => (drag.current = null)}
      aria-label="Kanvas perbedaan"
    >
      <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.zoom})` }}>
        <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width="1" height="1">
          {diff.edges.map((e) => {
            const a = edgePos(e.from, "from", e.status === "removed"), b = edgePos(e.to, "to", e.status === "removed");
            if (!a || !b) return null;
            const color = e.status === "added" ? "var(--color-success)" : e.status === "removed" ? "var(--color-danger)" : "var(--color-muted)";
            return (
              <path
                key={`${e.from}>${e.to}:${e.status}`}
                d={wirePath(a, b)}
                fill="none"
                stroke={color}
                strokeWidth={e.status === "same" ? 1.5 : 3}
                strokeDasharray={e.status === "removed" ? "7 5" : undefined}
                opacity={e.status === "same" ? 0.5 : 1}
              />
            );
          })}
          {/* posisi lama kartu yang digeser */}
          {diff.nodes.filter((n) => n.moved && n.before).map((n) => (
            <g key={`ghost-${n.id}`}>
              <rect x={n.before!.position.x} y={n.before!.position.y} width={NODE_WIDTH} height={56} rx={12} fill="none" stroke="var(--color-accent)" strokeOpacity={0.45} strokeDasharray="5 5" />
              <line
                x1={n.before!.position.x + NODE_WIDTH / 2}
                y1={n.before!.position.y + 28}
                x2={n.after!.position.x + NODE_WIDTH / 2}
                y2={n.after!.position.y + 28}
                stroke="var(--color-accent)"
                strokeOpacity={0.45}
                strokeDasharray="3 4"
              />
            </g>
          ))}
        </svg>
        {diff.nodes.map((n) => {
          const meta = NODE_METAS[n.type as NodeType];
          const st = STATUS[n.status];
          const p = pos(n);
          const Icon = meta?.icon;
          return (
            <button
              key={n.id}
              type="button"
              data-diff-node={n.id}
              data-diff-status={n.status}
              onClick={() => onSelect(n.id)}
              className={cn(
                "absolute rounded-xl border-[1.5px] bg-panel text-left shadow-[0_4px_14px_#0a0d1818] transition-opacity",
                st.card,
                selected === n.id && "opacity-100 outline-[3px] outline-offset-2 outline-accent",
              )}
              style={{ left: p.x, top: p.y, width: NODE_WIDTH }}
              title={n.status === "changed" ? n.fields.map((f) => f.label).join("\n") : st.label}
            >
              <span className="flex items-center gap-2.5 px-3 py-2.5">
                <span className="grid size-7 flex-none place-items-center rounded-lg text-white" style={{ background: meta?.color ?? "#888" }}>
                  {Icon && <Icon className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <b className={cn("block truncate font-display text-sm font-semibold", n.status === "removed" && "line-through")}>{n.name}</b>
                  <span className="block truncate text-xs text-muted">{TYPE_LABELS[n.type] ?? n.type}</span>
                </span>
              </span>
              {st.badge && (
                <span className={`absolute -top-2.5 right-2 rounded-full px-1.5 py-px text-[11px] font-semibold ${st.badge}`}>
                  {st.label}{n.status === "changed" ? ` · ${n.fields.length}` : ""}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="absolute right-2 bottom-2 flex overflow-hidden rounded-lg border border-line bg-panel shadow-sm">
        <button type="button" className="grid size-8 place-items-center hover:bg-canvas" onClick={() => zoomBy(1 / 1.2)} aria-label="Perkecil"><Minus className="size-4" /></button>
        <button type="button" className="grid size-8 place-items-center hover:bg-canvas" onClick={() => zoomBy(1.2)} aria-label="Perbesar"><Plus className="size-4" /></button>
        <button type="button" className="grid size-8 place-items-center hover:bg-canvas" onClick={() => setView(null)} aria-label="Paskan ke layar"><Maximize className="size-4" /></button>
      </div>
    </div>
  );
}
