import { ACTIONS, GET_PROPS, NEEDS_VALUE, NEEDS_VAR, NEEDS_XPATH } from "@/shared/constants";
import type { ScenarioStep, StepAction } from "@/shared/types";
import { Input } from "@/components/ui/input";
import { ItemLabel } from "@/components/ui/item-card";
import { Select } from "@/components/ui/select";

export function StepItem({ step, edit }: { step: ScenarioStep; edit: (patch: Partial<ScenarioStep>) => void }) {
  const a = step.action;
  return (
    <>
      <Select value={a} options={ACTIONS} onValueChange={(v) => edit({ action: v as StepAction })} aria-label="Aksi" />
      {NEEDS_XPATH.includes(a) && (
        <Input mono value={step.xpath} placeholder="//button[@id='submit']" aria-label="XPath" onChange={(e) => edit({ xpath: e.target.value })} />
      )}
      {NEEDS_VALUE[a] && (
        <Input value={step.value} placeholder={NEEDS_VALUE[a]} aria-label={NEEDS_VALUE[a]} onChange={(e) => edit({ value: e.target.value })} />
      )}
      {a === "get" && (
        <>
          <Select value={step.prop || "text"} options={GET_PROPS} onValueChange={(v) => edit({ prop: v })} aria-label="Yang diambil" />
          {step.prop === "attr" && <Input value={step.attr || ""} placeholder="Nama atribut, misal href" aria-label="Atribut" onChange={(e) => edit({ attr: e.target.value })} />}
          {step.prop === "expr" && <ItemLabel>Isi XPath dengan ekspresi, misal count(//table//tbody/tr) atau normalize-space(//h1)</ItemLabel>}
        </>
      )}
      {(NEEDS_VAR.includes(a) || a === "download") && (
        <>
          <ItemLabel>{a === "download" ? "Simpan nama file ke variabel (opsional)" : "Simpan ke variabel"}</ItemLabel>
          <Input value={step.var || ""} placeholder="misal harga_ui" aria-label="Nama variabel" onChange={(e) => edit({ var: e.target.value })} />
        </>
      )}
    </>
  );
}
