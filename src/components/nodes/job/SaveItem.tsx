import { JOB_SAVE_SOURCES } from "@/shared/constants";
import type { JobSave } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function JobSaveItem({ s, edit }: { s: JobSave; edit: (patch: Partial<JobSave>) => void }) {
  return (
    <>
      <ItemField label="Simpan ke variabel">
        <Input value={s.var} placeholder="misal jumlah_diproses" onChange={(e) => edit({ var: e.target.value })} />
      </ItemField>
      <ItemField label="Ambil dari">
        <Select value={s.source} options={JOB_SAVE_SOURCES} onValueChange={(v) => edit({ source: v as JobSave["source"] })} />
      </ItemField>
      {s.source === "regex" && (
        <ItemField label="Pola regex" hint="Grup pertama ( … ) yang diambil; tanpa grup = seluruh kecocokan.">
          <Input mono value={s.pattern || ""} placeholder="misal Diproses: (\d+) data" onChange={(e) => edit({ pattern: e.target.value })} />
        </ItemField>
      )}
    </>
  );
}
