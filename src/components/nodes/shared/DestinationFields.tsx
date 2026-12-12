// Pilihan tempat menyimpan file hasil kartu: folder hasil run atau folder lokal.
import type { Destination } from "@/shared/types";
import { Field, Hint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { Update } from "../types";

export function DestinationFields<D extends { dest: Destination; localPath: string }>({ data, update }: { data: D; update: Update<D> }) {
  return (
    <>
      <Field group>
        <Segmented
          value={data.dest === "folder" ? "folder" : "run"}
          options={[["run", "Hasil run"], ["folder", "Folder lokal"]]}
          onChange={(v) => update((d) => void (d.dest = v))}
        />
      </Field>
      {data.dest === "folder" ? (
        <Field label="Folder tujuan" hint="Folder di komputer yang menjalankan QA Flow.">
          <Input value={data.localPath} placeholder="/Users/nama/Documents/qa" onChange={(e) => update((d) => void (d.localPath = e.target.value))} />
        </Field>
      ) : (
        <Hint>Disimpan di data/runs/&lt;runId&gt;/, link-nya muncul di log.</Hint>
      )}
    </>
  );
}
