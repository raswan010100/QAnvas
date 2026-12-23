"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, type LogEntry } from "@/stores/editor";
import { cn } from "@/lib/utils";

const LEVEL_CLASS = { info: "text-[#cfd6ea]", ok: "text-[#3ddc97]", warn: "text-warning", error: "text-[#ff6b81]" };
const RUN_FILE = /((?:\/runs\/[A-Za-z0-9_-]+\/|\/api\/reports\/[A-Za-z0-9_-]+\/file\/)[^\s]+)/;

/** Baris log; path /runs/... dijadikan link ke file hasil run. */
function LogLine({ entry, showRun }: { entry: LogEntry; showRun?: boolean }) {
  const parts = entry.msg.split(RUN_FILE);
  return (
    <div className={cn("whitespace-pre-wrap", LEVEL_CLASS[entry.level])}>
      {new Date(entry.t).toLocaleTimeString("id-ID")}{"  "}
      {showRun && entry.startName && <span className="mr-1 rounded bg-white/10 px-1 text-[11px] text-[#9fb0d6]">{entry.startName}</span>}
      {parts.map((p, i) =>
        i % 2 ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" className="text-[#7aa2ff] underline-offset-2 hover:underline">
            {decodeURIComponent(p)}
          </a>
        ) : (
          p
        ),
      )}
    </div>
  );
}

/** Panel bawah: tab Log dan Variabel. */
export function LogPanel() {
  const logs = useEditor((s) => s.logs);
  const vars = useEditor((s) => s.vars);
  const runs = useEditor((s) => s.runs);
  const [tab, setTab] = useState<"log" | "vars">("log");
  // filter log per alur Start: "" = semua
  const [runFilter, setRunFilter] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const names = Object.keys(vars);

  // alur yang punya baris log (urut sesuai kemunculan), untuk pilihan filter
  const runList = useMemo(() => {
    const seen = new Map<string, string>();
    for (const l of logs) if (l.startId) seen.set(l.startId, l.startName || "Start");
    return [...seen].map(([id, name]) => ({ id, name, running: !!runs[id]?.running }));
  }, [logs, runs]);
  const shownLogs = runFilter ? logs.filter((l) => l.startId === runFilter) : logs;
  // tampilkan label alur hanya saat beberapa alur bercampur (filter "semua" dan lebih dari satu alur)
  const showRunLabel = !runFilter && runList.length > 1;

  useEffect(() => {
    if (tab === "log" && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [shownLogs, tab]);

  const tabButton = (id: "log" | "vars", label: React.ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={cn("min-h-7 rounded-t-md px-2.5 text-xs font-semibold", tab === id ? "bg-[#141a2c] text-white" : "text-[#8d96ad] hover:text-white")}
    >
      {label}
    </button>
  );

  return (
    <div className="col-start-2 row-start-2 flex min-h-0 flex-col border-t border-line bg-console max-[900px]:col-start-1 max-[900px]:row-start-auto max-[900px]:min-h-52">
      <div className="flex items-center gap-0.5 px-2.5 pt-1.5" role="tablist">
        {tabButton("log", "Log")}
        {tabButton("vars", <>Variabel {names.length > 0 && `(${names.length})`}</>)}
        {tab === "log" && runList.length > 1 && (
          <select
            aria-label="Saring log per alur"
            value={runFilter}
            onChange={(e) => setRunFilter(e.target.value)}
            className="ml-auto mb-1 min-h-7 rounded-md border border-[#2a3350] bg-[#141a2c] px-2 text-xs text-[#cfd6ea]"
          >
            <option value="">Semua alur ({runList.length})</option>
            {runList.map((r: { id: string; name: string; running: boolean }) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.running ? " — berjalan" : ""}
              </option>
            ))}
          </select>
        )}
      </div>
      <div ref={box} className="min-h-0 flex-1 overflow-auto px-3.5 py-2 font-mono text-[12.5px] leading-relaxed">
        {tab === "log" ? (
          shownLogs.map((l, i) => <LogLine key={i} entry={l} showRun={showRunLabel} />)
        ) : names.length ? (
          <table className="w-full border-collapse text-xs">
            <tbody>
              {names.map((n) => (
                <tr key={n} className="border-b border-[#1d2438] align-top">
                  <td className="whitespace-nowrap py-1 pr-3 text-[#7aa2ff]">{`{{${n}}}`}</td>
                  <td className="whitespace-nowrap py-1 pr-3 text-[#8d96ad]">{vars[n].type}</td>
                  <td className="break-words py-1 text-[#e8ebf5]">{vars[n].preview}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-[#8d96ad]">
            Belum ada variabel. Variabel dibuat oleh aksi “Ambil nilai” di Skenario, “Simpan ke variabel” di Database, dan kartu Baca File.
          </div>
        )}
      </div>
    </div>
  );
}
