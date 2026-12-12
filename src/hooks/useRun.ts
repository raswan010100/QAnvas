"use client";
import { useCallback } from "react";
import { api } from "@/lib/api";
import { useEditor } from "@/stores/editor";
import type { RunEvent } from "@/shared/types";

/** Jalankan workflow dan terima log / status / variabel lewat Server-Sent Events. */
export function useRun(flush: () => Promise<void>) {
  return useCallback(async () => {
    const store = useEditor.getState();
    if (store.running) return;
    await flush();
    store.startRun();
    try {
      const { runId } = await api.runWorkflow(store.workflow.id);
      const es = new EventSource(api.runEventsUrl(runId));
      es.onmessage = (m) => {
        const ev = JSON.parse(m.data) as RunEvent;
        const s = useEditor.getState();
        if (ev.type === "log") s.log(ev.level, ev.msg, ev.t);
        if (ev.type === "node") s.setNodeStatus(ev.nodeId, ev.status);
        if (ev.type === "var") s.setVar(ev.name, { type: ev.vtype, preview: ev.preview, columns: ev.columns, count: ev.count, sample: ev.sample });
        if (ev.type === "done") {
          es.close();
          s.finishRun();
        }
      };
      es.onerror = () => {
        es.close();
        const s = useEditor.getState();
        s.log("error", "Koneksi log terputus");
        s.finishRun();
      };
    } catch (e) {
      const s = useEditor.getState();
      s.log("error", (e as Error).message);
      s.finishRun();
    }
  }, [flush]);
}
