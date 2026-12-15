import { AUTH_TYPES, BODY_TYPES, HTTP_METHODS } from "@/shared/constants";
import type { ApiData } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import { KeyValueList } from "../shared/KeyValueList";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { apiMeta } from "./meta";
import { ApiSaveItem } from "./SaveItem";

export function ApiForm({ data, update }: NodeFormProps<"api">) {
  const saves = listEditor(update, "saves");
  const set = <K extends keyof ApiData>(key: K, value: ApiData[K]) => update((d) => void (d[key] = value));
  const hasBody = !["GET", "HEAD"].includes(data.method);

  return (
    <>
      <NameField data={data} update={update} />
      <Section title="Request">
        <Row cols="110px 1fr">
          <Field label="Method">
            <Select value={data.method} options={HTTP_METHODS} onValueChange={(v) => set("method", v as ApiData["method"])} />
          </Field>
          <Field label="URL">
            <Input mono value={data.url} placeholder="https://api.contoh.id/v1/orders?id={{id}}" onChange={(e) => set("url", e.target.value)} />
          </Field>
        </Row>
        <Field label="Header" group>
          <KeyValueList items={data.headers} onChange={(v) => set("headers", v)} keyLabel="Nama header" valueLabel="Nilai" keyPlaceholder="misal Accept" valuePlaceholder="misal application/json" addLabel="+ Header" />
        </Field>
        {hasBody && (
          <>
            <Field label="Body">
              <Select value={data.bodyType} options={BODY_TYPES} onValueChange={(v) => set("bodyType", v as ApiData["bodyType"])} />
            </Field>
            {(data.bodyType === "json" || data.bodyType === "text") && (
              <Field hint={data.bodyType === "json" ? "Boleh memakai {{variabel}}, misal \"nomor\": \"{{akun_baru}}\"." : undefined}>
                <Textarea
                  mono
                  spellCheck={false}
                  className="min-h-32"
                  value={data.body}
                  placeholder={data.bodyType === "json" ? '{\n  "nama": "QA",\n  "nomor": "{{akun_baru}}"\n}' : "isi body"}
                  aria-label="Isi body"
                  onChange={(e) => set("body", e.target.value)}
                />
              </Field>
            )}
            {data.bodyType === "form" && (
              <KeyValueList items={data.form} onChange={(v) => set("form", v)} keyLabel="Nama field" valueLabel="Nilai" keyPlaceholder="misal email" valuePlaceholder="misal qa@contoh.id" addLabel="+ Field" />
            )}
          </>
        )}
      </Section>

      <Section title="Autentikasi">
        <Field>
          <Select value={data.authType} options={AUTH_TYPES} onValueChange={(v) => set("authType", v as ApiData["authType"])} aria-label="Jenis autentikasi" />
        </Field>
        {data.authType === "basic" && (
          <>
            <Field label="Username"><Input value={data.username} onChange={(e) => set("username", e.target.value)} /></Field>
            <Field label="Password"><PasswordInput value={data.password} onChange={(v) => set("password", v)} /></Field>
          </>
        )}
        {data.authType === "bearer" && (
          <Field label="Token" hint="Dikirim sebagai header Authorization: Bearer …">
            <PasswordInput value={data.token} onChange={(v) => set("token", v)} />
          </Field>
        )}
      </Section>

      <Section title="Respons">
        <Row cols="120px 1fr">
          <Field label="Timeout (detik)"><Input type="number" value={data.timeoutSec} onChange={(e) => set("timeoutSec", e.target.value)} /></Field>
          <div className="pt-6">
            <Checkbox checked={data.failOnHttpError !== false} onChange={(v) => set("failOnHttpError", v)}>Hentikan run kalau status 400 ke atas</Checkbox>
          </div>
        </Row>
        <div className="mb-1.5 flex justify-end"><CollapseAll items={data.saves} onChange={saves.collapseAll} /></div>
        {data.saves.map((s, i) => (
          <ItemCard key={i} title={`Simpan ${i + 1}`} accent={apiMeta.color} onMove={(dir) => saves.move(i, dir)} onRemove={() => saves.remove(i)} collapsed={isCollapsed(s)} onToggle={() => saves.toggle(i)} drag={{ group: "saves", index: i, onMove: saves.moveTo }} summary={summarize.apiSave(s)}>
            <ApiSaveItem s={s} edit={(patch) => saves.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => saves.add({ var: "", source: "json", path: "" })}>+ Simpan nilai</Button>
        <Hint>
          <span className="mt-3 block">Nilai yang disimpan bisa dicek di kartu Verify, misalnya {"{{status_api}}"} sama dengan 200.</span>
        </Hint>
      </Section>
    </>
  );
}
