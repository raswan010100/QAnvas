// Ganti isi / buka-tutup panel kiri. Kanvas melebar atau menyempit dari sisi kiri,
// jadi pandangan digeser supaya kartu tetap di tempatnya di layar.
import { useEditor } from "@/stores/editor";
import { leftPanelWidth, useLayout, type LeftView } from "@/stores/layout";

export function changeLeft(view: LeftView, open: boolean) {
  const { leftView, leftOpen, setLeft } = useLayout.getState();
  const before = leftPanelWidth(leftView, leftOpen);
  const after = leftPanelWidth(view, open);
  setLeft(view, open);
  if (before !== after) {
    const { pan, setPan } = useEditor.getState();
    setPan({ x: pan.x + (before - after), y: pan.y });
  }
}
