import { JOB_SAVE_SOURCES } from "@/shared/constants";
import type { JobSave } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function JobSaveItem({ s, edit }: { s: JobSave; edit: (patch: Partial<JobSave>) => void }) {
  return (
    <>
      <ItemLabel>Simpan ke variabel</ItemLabel>
      <Input value={s.var} placeholder="misal jumlah_diproses" aria-label="Nama variabel" onChange={(e) => edit({ var: e.target.value })} />
      <Select value={s.source} options={JOB_SAVE_SOURCES} onValueChange={(v) => edit({ source: v as JobSave["source"] })} aria-label="Ambil dari" />
      {s.source === "regex" && (
        <>
          <Input mono value={s.pattern || ""} placeholder="Diproses: (\d+) data" aria-label="Pola regex" onChange={(e) => edit({ pattern: e.target.value })} />
          <ItemLabel>Grup pertama ( … ) yang diambil; tanpa grup = seluruh kecocokan.</ItemLabel>
        </>
      )}
    </>
  );
}
