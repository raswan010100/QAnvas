import { API_SAVE_SOURCES } from "@/shared/constants";
import type { ApiSave } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function ApiSaveItem({ s, edit }: { s: ApiSave; edit: (patch: Partial<ApiSave>) => void }) {
  return (
    <>
      <ItemField label="Simpan ke variabel">
        <Input value={s.var} placeholder="misal id_pesanan" onChange={(e) => edit({ var: e.target.value })} />
      </ItemField>
      <ItemField label="Ambil dari">
        <Select value={s.source} options={API_SAVE_SOURCES} onValueChange={(v) => edit({ source: v as ApiSave["source"] })} />
      </ItemField>
      {s.source === "json" && (
        <ItemField label="Path JSON">
          <Input mono value={s.path || ""} placeholder="misal data.items[0].id" onChange={(e) => edit({ path: e.target.value })} />
        </ItemField>
      )}
      {s.source === "header" && (
        <ItemField label="Nama header">
          <Input mono value={s.path || ""} placeholder="misal X-Request-Id" onChange={(e) => edit({ path: e.target.value })} />
        </ItemField>
      )}
    </>
  );
}
