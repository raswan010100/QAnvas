// Ukuran kartu di kanvas, dipakai untuk menggambar kabel tanpa mengukur DOM.
export const NODE_WIDTH = 220;
export const PORT_Y = 30;
export const GRID = 11;

export const snap = (v: number) => Math.round(v / GRID) * GRID;

export function wirePath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = Math.max(50, Math.abs(b.x - a.x) / 2);
  return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
}
