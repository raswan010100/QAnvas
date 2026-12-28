"use client";
import { useCallback } from "react";
import { api, NEED_REPORT_FOLDER } from "@/lib/api";
import { useEditor } from "@/stores/editor";
import type { RunEvent } from "@/shared/types";

/**
 * Jalankan workflow dari satu kartu Start (tombol ▶ di kartu itu), lalu terima
 * log / status / variabel lewat Server-Sent Events. Beberapa alur Start bisa berjalan
 * bersamaan: tiap run punya id sendiri dan event-nya ditandai dengan startId-nya.
 */
export function useRun(flush: () => Promise<void>) {
  return useCallback(async (startId: string) => {
    const store = useEditor.getState();
    // alur ini sudah berjalan — jangan jalankan dua kali; alur Start lain tetap boleh
    if (store.runs[startId]?.running) return;
    const name = store.workflow.nodes.find((n) => n.id === startId)?.data.name || "Start";
    await flush();
    useEditor.getState().startRun(startId, name);
    try {
      const { runId } = await api.runWorkflow(store.workflow.id, startId);
      useEditor.getState().setRunId(startId, runId);
      const es = new EventSource(api.runEventsUrl(runId));
      es.onmessage = (m) => {
        const ev = JSON.parse(m.data) as RunEvent;
        const s = useEditor.getState();
        if (ev.type === "log") s.log(ev.level, ev.msg, ev.t, startId, name);
        else if (ev.type === "node") s.setNodeStatus(ev.nodeId, ev.status);
        else if (ev.type === "loop") s.setLoopProgress(ev.nodeId, { i: ev.i, n: ev.n, passed: ev.passed, failed: ev.failed, until: ev.until });
        else if (ev.type === "var") s.setVar(ev.name, { type: ev.vtype, preview: ev.preview, columns: ev.columns, count: ev.count, sample: ev.sample });
        else if (ev.type === "done") {
          es.close();
          s.finishRun(startId);
        }
      };
      es.onerror = () => {
        es.close();
        const s = useEditor.getState();
        s.log("error", `Koneksi log terputus (${name})`, Date.now(), startId, name);
        s.finishRun(startId);
      };
    } catch (e) {
      const s = useEditor.getState();
      const err = e as Error & { code?: string };
      s.log("error", `✕ ${name}: ${err.message}`, Date.now(), startId, name);
      s.finishRun(startId);
      // run tidak pernah dimulai: kartu Start jangan tetap bertanda "berjalan"
      useEditor.setState((st) => {
        const status = { ...st.status };
        delete status[startId];
        return { status };
      });
      // folder report belum ditentukan: buka menu Report supaya bisa langsung memilih folder
      if (err.code === "REPORT_DIR_MISSING") window.dispatchEvent(new CustomEvent(NEED_REPORT_FOLDER, { detail: err.message }));
    }
  }, [flush]);
}
