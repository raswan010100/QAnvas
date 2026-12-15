import type { JobData } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { jobMeta } from "./meta";
import { JobSaveItem } from "./SaveItem";

export function JobForm({ data, update }: NodeFormProps<"job">) {
  const saves = listEditor(update, "saves");
  const set = <K extends keyof JobData>(key: K, value: JobData[K]) => update((d) => void (d[key] = value));

  return (
    <>
      <NameField data={data} update={update} />
      <Section title="Server (SSH)">
        <Row cols="1fr 90px">
          <Field label="Host"><Input value={data.host} placeholder="batch.contoh.id" onChange={(e) => set("host", e.target.value)} /></Field>
          <Field label="Port"><Input type="number" value={data.port} onChange={(e) => set("port", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
        </Row>
        <Field label="Username"><Input value={data.username} placeholder="deploy" onChange={(e) => set("username", e.target.value)} /></Field>
        <Field label="Login dengan" group>
          <Segmented value={data.authType} options={[["password", "Password"], ["key", "Private key"]]} onChange={(v) => set("authType", v)} />
        </Field>
        {data.authType === "password" ? (
          <Field label="Password"><PasswordInput value={data.password} onChange={(v) => set("password", v)} /></Field>
        ) : (
          <>
            <Field label="Path private key" hint="File di komputer yang menjalankan QAnvas.">
              <Input mono value={data.keyPath} placeholder="~/.ssh/id_rsa" onChange={(e) => set("keyPath", e.target.value)} />
            </Field>
            <Field label="Passphrase key (kosongkan kalau tidak ada)"><PasswordInput value={data.passphrase} onChange={(v) => set("passphrase", v)} /></Field>
          </>
        )}
      </Section>

      <Section title="Perintah">
        <Field hint="Beberapa baris dijalankan berurutan seperti script shell. Boleh memakai {{variabel}}.">
          <Textarea
            mono
            spellCheck={false}
            className="min-h-28"
            value={data.command}
            placeholder={"php artisan settlement:run --date={{tanggal}}"}
            aria-label="Perintah"
            onChange={(e) => set("command", e.target.value)}
          />
        </Field>
        <Field label="Folder kerja (opsional)">
          <Input mono value={data.cwd} placeholder="/var/www/app" onChange={(e) => set("cwd", e.target.value)} />
        </Field>
        <Row>
          <Field label="Timeout (detik)"><Input type="number" value={data.timeoutSec} onChange={(e) => set("timeoutSec", e.target.value)} /></Field>
          <Field label="Exit code berhasil"><Input type="number" value={data.expectExit} onChange={(e) => set("expectExit", e.target.value)} /></Field>
        </Row>
        <Hint>Job dihentikan kalau melewati timeout. Run gagal kalau exit code berbeda dari yang diisi.</Hint>
      </Section>

      <Section title="Simpan hasil ke variabel" actions={<CollapseAll items={data.saves} onChange={saves.collapseAll} />}>
        {data.saves.map((s, i) => (
          <ItemCard key={i} title={`Simpan ${i + 1}`} accent={jobMeta.color} onMove={(dir) => saves.move(i, dir)} onRemove={() => saves.remove(i)} collapsed={isCollapsed(s)} onToggle={() => saves.toggle(i)} drag={{ group: "saves", index: i, onMove: saves.moveTo }} summary={summarize.jobSave(s)}>
            <JobSaveItem s={s} edit={(patch) => saves.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => saves.add({ var: "", source: "regex", pattern: "" })}>+ Simpan nilai</Button>
      </Section>
    </>
  );
}
