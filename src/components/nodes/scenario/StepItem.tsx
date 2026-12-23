import { ACTIONS, GET_PROPS, NEEDS_VALUE, NEEDS_VAR, NEEDS_XPATH } from "@/shared/constants";
import type { ScenarioStep, StepAction } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemField } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

const VALUE_EXAMPLE: Record<string, string> = {
  open: "misal https://contoh.id/login",
  type: "misal qa@contoh.id atau {{email}}",
  assertText: "misal Berhasil disimpan",
  wait: "misal 1000",
};

export function StepItem({ step, edit }: { step: ScenarioStep; edit: (patch: Partial<ScenarioStep>) => void }) {
  const a = step.action;
  return (
    <>
      <ItemField label="Nama langkah (opsional)">
        <Input value={step.label ?? ""} placeholder="misal Klik tombol login" onChange={(e) => edit({ label: e.target.value })} />
      </ItemField>
      <ItemField label="Aksi">
        <Select value={a} options={ACTIONS} onValueChange={(v) => edit({ action: v as StepAction })} />
      </ItemField>
      {NEEDS_XPATH.includes(a) && (
        <ItemField label="XPath elemen" hint={a === "get" && step.prop === "expr" ? "Isi dengan ekspresi, misal count(//table//tbody/tr) atau normalize-space(//h1)" : undefined}>
          <Input mono value={step.xpath} placeholder="misal //button[@id='submit']" onChange={(e) => edit({ xpath: e.target.value })} />
        </ItemField>
      )}
      {NEEDS_VALUE[a] && (
        <ItemField label={NEEDS_VALUE[a]}>
          <Input value={step.value} placeholder={VALUE_EXAMPLE[a] || ""} onChange={(e) => edit({ value: e.target.value })} />
        </ItemField>
      )}
      {a === "get" && (
        <ItemField label="Yang diambil">
          <Select value={step.prop || "text"} options={GET_PROPS} onValueChange={(v) => edit({ prop: v })} />
        </ItemField>
      )}
      {a === "get" && step.prop === "attr" && (
        <ItemField label="Nama atribut">
          <Input value={step.attr || ""} placeholder="misal href" onChange={(e) => edit({ attr: e.target.value })} />
        </ItemField>
      )}
      <ItemField label="Screenshot setelah langkah ini">
        <Select
          value={step.shot ?? ""}
          options={{
            "": "Tidak",
            screen: "Layar yang terlihat",
            full: "Satu halaman penuh",
            ...(NEEDS_XPATH.includes(a) ? { element: "Elemen ini saja" } : {}),
          }}
          onValueChange={(v) => edit({ shot: v as ScenarioStep["shot"] })}
        />
      </ItemField>
      {step.shot && (
        <ItemField label="Keterangan screenshot di report (opsional)">
          <Input value={step.shotLabel ?? ""} placeholder="kosong = nama langkah, misal Halaman setelah login" onChange={(e) => edit({ shotLabel: e.target.value })} />
        </ItemField>
      )}
      {(NEEDS_VAR.includes(a) || a === "download") && (
        <ItemField label={a === "download" ? "Simpan nama file ke variabel (opsional)" : "Simpan ke variabel"}>
          <Input value={step.var || ""} placeholder="misal harga_ui" onChange={(e) => edit({ var: e.target.value })} />
        </ItemField>
      )}
    </>
  );
}
