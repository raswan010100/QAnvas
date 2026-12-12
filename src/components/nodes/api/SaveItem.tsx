import { API_SAVE_SOURCES } from "@/shared/constants";
import type { ApiSave } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function ApiSaveItem({ s, edit }: { s: ApiSave; edit: (patch: Partial<ApiSave>) => void }) {
  return (
    <>
      <ItemLabel>Simpan ke variabel</ItemLabel>
      <Input value={s.var} placeholder="misal id_pesanan" aria-label="Nama variabel" onChange={(e) => edit({ var: e.target.value })} />
      <Select value={s.source} options={API_SAVE_SOURCES} onValueChange={(v) => edit({ source: v as ApiSave["source"] })} aria-label="Ambil dari" />
      {s.source === "json" && <Input mono value={s.path || ""} placeholder="data.items[0].id" aria-label="Path JSON" onChange={(e) => edit({ path: e.target.value })} />}
      {s.source === "header" && <Input mono value={s.path || ""} placeholder="X-Request-Id" aria-label="Nama header" onChange={(e) => edit({ path: e.target.value })} />}
    </>
  );
}
