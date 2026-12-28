"use client";
import { useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useEditor } from "@/stores/editor";
import { ignoredInLoop, LOOP_MAX, loopMembers, nestedLoops } from "@/shared/loop";
import type { LoopData } from "@/shared/types";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";

export function LoopForm({ nodeId, data, update }: NodeFormProps<"loop">) {
  const set = <K extends keyof LoopData>(k: K, v: LoopData[K]) => update((d) => void (d[k] = v));
  const nodes = useEditor((s) => s.workflow.nodes);
  // isi kotak saat ini (kartu yang posisinya di dalam bingkai)
  const { inside, ignored, nested } = useMemo(() => {
    const members = loopMembers(nodes);
    const self = nodes.find((n) => n.id === nodeId);
    return {
      inside: nodes.filter((n) => members.get(n.id) === nodeId),
      ignored: self ? ignoredInLoop(nodes, self) : [],
      nested: nestedLoops(nodes).has(nodeId),
    };
  }, [nodes, nodeId]);
  const rowVar = data.rowVar || "baris";

  return (
    <>
      <NameField data={data} update={update} />
      <Section title="Cara mengulang">
        <Field>
          <Segmented
            value={data.mode}
            options={[
              ["rows", "Setiap baris data"],
              ["count", "N kali"],
              ["until", "Sampai berhasil"],
            ]}
            onChange={(v) => set("mode", v)}
          />
        </Field>
        {data.mode === "rows" && (
          <>
            <Field label="Tabel / daftar yang diulang" hint="Variabel dari Baca File, Database, Set Variabel, atau menu Variabel, misal users">
              <Input mono value={data.source} placeholder="misal users" onChange={(e) => set("source", e.target.value.replace(/[{}]/g, "").trim())} />
            </Field>
            <Field label="Nama variabel baris" hint={`Di dalam kotak: {{${rowVar}.nama_kolom}}, misal {{${rowVar}.username}}`}>
              <Input mono value={data.rowVar} placeholder="baris" onChange={(e) => set("rowVar", e.target.value.trim())} />
            </Field>
          </>
        )}
        {data.mode === "count" && (
          <Field label="Jumlah putaran" hint={`1–${LOOP_MAX}, atau {{variabel}}`}>
            <Input mono value={String(data.count ?? "")} placeholder="misal 5" onChange={(e) => set("count", e.target.value)} />
          </Field>
        )}
        {data.mode === "until" && (
          <>
            <Hint>
              Isi kotak diulang sampai semua kartunya lulus (termasuk kartu Verify). Percobaan yang gagal lalu diulang tidak dihitung gagal.
            </Hint>
            <Field label="Maksimal percobaan">
              <Input mono value={String(data.maxTries ?? "")} placeholder="misal 10" onChange={(e) => set("maxTries", e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Jeda antar putaran (detik)" hint={data.mode === "until" ? "misal 30 untuk menunggu job / file" : "kosongkan kalau tidak perlu"}>
          <Input mono value={String(data.delaySec ?? "")} placeholder={data.mode === "until" ? "misal 30" : "0"} onChange={(e) => set("delaySec", e.target.value)} />
        </Field>
      </Section>

      <Section title={data.mode === "until" ? "Kalau tetap gagal" : "Kalau sebuah putaran gagal"}>
        <Field>
          <Segmented
            value={data.onFail || "continue"}
            options={[
              ["continue", data.mode === "until" ? "Lanjut ke kartu berikutnya" : "Lanjut ke putaran berikutnya"],
              ["stop", "Hentikan run"],
            ]}
            onChange={(v) => set("onFail", v)}
          />
        </Field>
        <Hint>
          {data.onFail === "stop"
            ? "Run berhenti di putaran pertama yang gagal."
            : "Semua putaran tetap dijalankan; kegagalan dikumpulkan dan run dinyatakan gagal di akhir."}
        </Hint>
        <Checkbox checked={!!data.freshBrowser} onChange={(v) => set("freshBrowser", v)}>
          Buka browser baru di setiap putaran (misal login dengan akun berbeda di tiap baris)
        </Checkbox>
      </Section>

      <Section title="Isi kotak">
        {nested && <Hint tone="danger">Kotak ini bersarang dengan kotak Ulangi lain. Kotak di dalam kotak belum didukung, pindahkan keluar.</Hint>}
        {inside.length ? (
          <ol className="mb-2 list-decimal pl-5 text-[13px]">
            {inside.map((n) => (
              <li key={n.id}>{n.data.name}</li>
            ))}
          </ol>
        ) : (
          <Hint>Belum ada kartu di dalam bingkai. Seret kartu ke dalam bingkai di kanvas.</Hint>
        )}
        {ignored.length > 0 && <Hint>{ignored.map((n) => (n.data as { name?: string })?.name ?? n.type).join(", ")} tidak ikut diulang (kartu Start dan Generate Report).</Hint>}
        <Hint>
          Variabel di setiap putaran: {"{{putaran}}"}, {"{{jumlah_putaran}}"}
          {data.mode === "rows" ? `, {{${rowVar}.nama_kolom}}` : ""}.
        </Hint>
      </Section>
    </>
  );
}
