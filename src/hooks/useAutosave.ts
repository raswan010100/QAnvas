"use client";
import { useCallback, useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { useEditor } from "@/stores/editor";

const DELAY = 700;

/**
 * Simpan workflow otomatis setiap ada perubahan (ditunda sebentar).
 * Mengembalikan flush(): simpan sekarang juga, dipakai sebelum run / pindah workflow.
 */
export function useAutosave(onSaved?: (name: string) => void, paused = false) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(paused);
  useEffect(() => void (pausedRef.current = paused), [paused]);
  const savedRevision = useRef(0);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const { workflow, revision, setSaveState, log } = useEditor.getState();
    // tab terkunci (dibuka juga di tab lain): jangan menimpa file
    if (pausedRef.current) return;
    if (revision === savedRevision.current) return;
    setSaveState("saving");
    try {
      await api.saveWorkflow(workflow);
      savedRevision.current = revision;
      setSaveState("saved");
      onSaved?.(workflow.name);
    } catch (e) {
      setSaveState("error");
      log("error", `Gagal menyimpan: ${(e as Error).message}`);
    }
  }, [onSaved]);

  useEffect(
    () =>
      useEditor.subscribe((s, prev) => {
        if (pausedRef.current) return;
        if (s.revision === prev.revision || s.revision === 0) return;
        s.setSaveState("saving");
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(flush, DELAY);
      }),
    [flush],
  );

  // simpan sebelum tab ditutup
  useEffect(() => {
    const onLeave = () => void flush();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flush]);

  return flush;
}
