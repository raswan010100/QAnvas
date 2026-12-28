// Kotak "Ulangi" di kanvas: kartu yang posisinya berada di dalam bingkai menjadi isi putaran.
// Dipakai bersama oleh kanvas (gambar, geser bingkai beserta isinya) dan mesin run.

/** ukuran kartu biasa di kanvas (lihat components/canvas/geometry.ts) */
const CARD_W = 220;
const CARD_H = 56;
/** tinggi kepala bingkai (judul + pengaturan); isi dimulai di bawahnya */
export const LOOP_HEADER = 56;
export const LOOP_MIN_W = 300;
export const LOOP_MIN_H = 170;
export const LOOP_DEFAULT_W = 560;
export const LOOP_DEFAULT_H = 300;
/** batas putaran, supaya run tidak berjalan tanpa akhir */
export const LOOP_MAX = 1000;

type N = { id: string; type: string; position: { x: number; y: number }; data?: unknown };

/** Kartu yang tidak pernah ikut diulang walau berada di dalam bingkai. */
const NEVER_INSIDE = new Set(["start", "report"]);

export function loopSize(n: N) {
  const d = (n.data || {}) as { width?: unknown; height?: unknown };
  const w = Number(d.width), h = Number(d.height);
  return { w: Math.max(LOOP_MIN_W, Number.isFinite(w) && w > 0 ? w : LOOP_DEFAULT_W), h: Math.max(LOOP_MIN_H, Number.isFinite(h) && h > 0 ? h : LOOP_DEFAULT_H) };
}

/** Titik (x, y) berada di area isi bingkai (di bawah kepala bingkai)? */
function insideFrame(loop: N, x: number, y: number) {
  const { w, h } = loopSize(loop);
  const { x: lx, y: ly } = loop.position;
  return x >= lx && x <= lx + w && y >= ly + LOOP_HEADER && y <= ly + h;
}

/**
 * Isi setiap kotak Ulangi: id kartu → id kotak. Kartu ikut sebuah kotak bila titik tengahnya berada di dalam
 * bingkai (bingkai bertumpuk: yang terkecil). Kotak di dalam kotak lain tidak dihitung sebagai isi (lihat nestedLoops).
 */
export function loopMembers(nodes: N[]): Map<string, string> {
  const loops = nodes.filter((n) => n.type === "loop");
  const out = new Map<string, string>();
  if (!loops.length) return out;
  for (const n of nodes) {
    if (n.type === "loop" || NEVER_INSIDE.has(n.type)) continue;
    const cx = n.position.x + CARD_W / 2, cy = n.position.y + CARD_H / 2;
    let best: N | null = null;
    let bestArea = Infinity;
    for (const l of loops) {
      if (!insideFrame(l, cx, cy)) continue;
      const { w, h } = loopSize(l);
      if (w * h < bestArea) {
        best = l;
        bestArea = w * h;
      }
    }
    if (best) out.set(n.id, best.id);
  }
  return out;
}

/**
 * Kotak Ulangi yang bersarang (belum didukung): berisi id kotak yang berada di dalam kotak lain,
 * dan juga id kotak yang membungkusnya.
 */
export function nestedLoops(nodes: N[]): Set<string> {
  const loops = nodes.filter((n) => n.type === "loop");
  const out = new Set<string>();
  for (const a of loops)
    for (const b of loops)
      if (a !== b && insideFrame(b, a.position.x + 10, a.position.y + LOOP_HEADER / 2)) {
        out.add(a.id);
        out.add(b.id);
      }
  return out;
}

/** Kartu (start / report) yang berada di dalam bingkai tetapi tidak ikut diulang. */
export function ignoredInLoop(nodes: N[], loop: N): N[] {
  return nodes.filter((n) => NEVER_INSIDE.has(n.type) && insideFrame(loop, n.position.x + CARD_W / 2, n.position.y + CARD_H / 2));
}
