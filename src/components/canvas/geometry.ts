// Ukuran kartu di kanvas, dipakai untuk menggambar kabel tanpa mengukur DOM.
export const NODE_WIDTH = 220;
export const PORT_Y = 30;
export const GRID = 11;

export const snap = (v: number) => Math.round(v / GRID) * GRID;

export function wirePath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = Math.max(50, Math.abs(b.x - a.x) / 2);
  return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
}

// ---------- zoom ----------
export const NODE_HEIGHT = 72; // perkiraan tinggi kartu, untuk "Paskan"
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));

type View = { pan: { x: number; y: number }; zoom: number };

/** Zoom ke `zoom` dengan titik layar (px, py) tetap di tempat. */
export function zoomAt(view: View, zoom: number, px: number, py: number): View {
  const z = clampZoom(zoom);
  const k = z / view.zoom;
  return { zoom: z, pan: { x: px - (px - view.pan.x) * k, y: py - (py - view.pan.y) * k } };
}

/** Pan & zoom supaya semua kartu terlihat di area width × height. */
export function fitView(nodes: { position: { x: number; y: number } }[], width: number, height: number, pad = 60): View {
  if (!nodes.length) return { pan: { x: 40, y: 30 }, zoom: 1 };
  const xs = nodes.map((n) => n.position.x), ys = nodes.map((n) => n.position.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const w = Math.max(...xs) + NODE_WIDTH - minX, h = Math.max(...ys) + NODE_HEIGHT - minY;
  const zoom = clampZoom(Math.min((width - pad * 2) / w, (height - pad * 2) / h, 1.25));
  return { zoom, pan: { x: (width - w * zoom) / 2 - minX * zoom, y: (height - h * zoom) / 2 - minY * zoom } };
}
