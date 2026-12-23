"use client";
// Pastikan satu workflow hanya diedit di satu tab. QAnvas menyimpan ke file yang sama tanpa
// penguncian, jadi dua tab yang membuka workflow sama akan saling menimpa (last-write-wins).
// Tab kedua dikunci (read-only) dengan pilihan "ambil alih". Workflow BERBEDA di tab lain tetap boleh.
//
// Antar-tab dihubungkan lewat BroadcastChannel (satu browser, satu origin):
//  - claim    : "saya mau membuka workflow X"
//  - busy     : "workflow X sudah saya pegang" (balasan pemilik aktif)
//  - takeover : "saya ambil alih workflow X" (pemilik lama menyimpan perubahannya lalu mengalah)
//  - released : "perubahan terakhir sudah tersimpan, silakan" (balasan pemilik lama)
// Tab yang mengambil alih lalu memuat ulang halaman, supaya isi yang tampil adalah versi terbaru
// (termasuk perubahan yang tadi dibuat di tab lain).
import { useCallback, useEffect, useRef, useState } from "react";

type Msg = { t: "claim" | "busy" | "takeover" | "released"; wf: string; tab: string };
const CHANNEL = "qanvas-tab-lock";
const CLAIM_MS = 350;
/** tunggu tab lama selesai menyimpan paling lama segini, lalu tetap muat ulang (tab lama mungkin sudah ditutup) */
const RELEASE_WAIT_MS = 2000;

export function useSingleTab(workflowId: string) {
  const [blocked, setBlocked] = useState(false);
  /** sedang mengambil alih: menunggu tab lama menyimpan, lalu memuat ulang */
  const [taking, setTaking] = useState(false);
  const takingRef = useRef(false);
  /** dipanggil saat tab lain mengambil alih: simpan perubahan yang belum tersimpan (lihat EditorApp) */
  const beforeRelease = useRef<(() => Promise<void>) | null>(null);
  const chan = useRef<BroadcastChannel | null>(null);
  const tabId = useRef("");
  const claimTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const owner = useRef(false); // apakah tab ini pemilik aktif workflow-nya
  const blockedRef = useRef(false);

  const post = useCallback(
    (t: Msg["t"]) => chan.current?.postMessage({ t, wf: workflowId, tab: tabId.current } satisfies Msg),
    [workflowId],
  );

  const claim = useCallback(() => {
    owner.current = false;
    blockedRef.current = false;
    setBlocked(false);
    post("claim");
    if (claimTimer.current) clearTimeout(claimTimer.current);
    // tidak ada yang menjawab "busy" dalam jeda singkat → tidak ada pemilik lain, jadi tab ini pemilik
    claimTimer.current = setTimeout(() => (owner.current = true), CLAIM_MS);
  }, [post]);

  const takeOver = useCallback(() => {
    if (takingRef.current) return;
    takingRef.current = true;
    setTaking(true);
    // tetap terkunci sampai halaman dimuat ulang: isi tab ini sudah usang dan tidak boleh tersimpan
    owner.current = true;
    if (claimTimer.current) clearTimeout(claimTimer.current);
    const reload = () => window.location.reload();
    const timer = setTimeout(reload, RELEASE_WAIT_MS);
    const ch = chan.current;
    if (ch) {
      ch.addEventListener("message", (e: MessageEvent<Msg>) => {
        if (e.data?.t === "released" && e.data.wf === workflowId && e.data.tab !== tabId.current) {
          clearTimeout(timer);
          reload();
        }
      });
    }
    post("takeover");
    if (!ch) {
      clearTimeout(timer);
      reload();
    }
  }, [post, workflowId]);

  /** Fungsi yang dijalankan sebelum tab ini mengalah ke tab lain (menyimpan perubahan terakhir). */
  const onRelease = useCallback((fn: (() => Promise<void>) | null) => {
    beforeRelease.current = fn;
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return; // browser lama: lewati proteksi
    if (!tabId.current) tabId.current = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    const ch = new BroadcastChannel(CHANNEL);
    chan.current = ch;
    const block = () => {
      blockedRef.current = true;
      setBlocked(true);
      if (claimTimer.current) clearTimeout(claimTimer.current);
    };
    const own = () => {
      owner.current = true;
      if (claimTimer.current) clearTimeout(claimTimer.current);
    };
    ch.onmessage = (e: MessageEvent<Msg>) => {
      const m = e.data;
      if (!m || m.wf !== workflowId || m.tab === tabId.current) return;
      if (m.t === "claim") {
        if (owner.current && !blockedRef.current) post("busy");
        // dua tab sama-sama baru membuka: pemenang deterministik = tabId terkecil
        else if (!owner.current && !blockedRef.current) {
          if (tabId.current < m.tab) {
            own();
            post("busy");
          } else block();
        }
      } else if (m.t === "busy") {
        if (!owner.current) block();
      } else if (m.t === "takeover") {
        owner.current = false;
        if (takingRef.current) return; // tab ini sendiri sedang mengambil alih dan akan dimuat ulang
        // simpan perubahan terakhir dulu (selagi belum terkunci), baru mengalah dan memberi tahu
        const save = beforeRelease.current;
        void Promise.resolve(save ? save() : undefined)
          .catch(() => {})
          .finally(() => {
            block();
            post("released");
          });
      }
    };
    const t = setTimeout(claim, 0); // hindari setState sinkron di dalam effect
    return () => {
      clearTimeout(t);
      if (claimTimer.current) clearTimeout(claimTimer.current);
      ch.close();
      chan.current = null;
    };
  }, [workflowId, claim, post]);

  return { blocked, takeOver, taking, onRelease };
}
