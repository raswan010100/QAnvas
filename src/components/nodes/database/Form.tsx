import { DB_PORTS, DB_TYPES } from "@/shared/constants";
import type { DbType } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemCard } from "@/components/ui/item-card";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { DestinationFields } from "../shared/DestinationFields";
import { CollapseAll } from "../shared/CollapseAll";
import { isCollapsed, listEditor } from "../shared/list";
import { summarize } from "../shared/summaries";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";
import { ConnectionTest } from "./ConnectionTest";
import { databaseMeta } from "./meta";
import { QueryItem } from "./QueryItem";

export function DatabaseForm({ data, update, nodeId, workflowId }: NodeFormProps<"database">) {
  const queries = listEditor(update, "queries");
  const set = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => update((d) => void (d[key] = value));
  const setType = (t: string) =>
    update((d) => {
      // port ikut berganti kalau masih memakai port bawaan
      if (d.port === "" || (Object.values(DB_PORTS) as (number | "")[]).includes(Number(d.port) as never)) d.port = DB_PORTS[t as DbType];
      d.dbType = t as DbType;
    });

  return (
    <>
      <NameField data={data} update={update} />

      <Section title="Koneksi">
        <Field label="Jenis database"><Select value={data.dbType} options={DB_TYPES} onValueChange={setType} /></Field>
        {data.dbType === "sqlite" ? (
          <Field label="Path file database"><Input value={data.file} placeholder="/Users/nama/data/app.db" onChange={(e) => set("file", e.target.value)} /></Field>
        ) : (
          <>
            <Row cols="1fr 90px">
              <Field label="Host"><Input value={data.host} placeholder="localhost" onChange={(e) => set("host", e.target.value)} /></Field>
              <Field label="Port"><Input type="number" value={data.port} onChange={(e) => set("port", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
            </Row>
            <Field label="Nama database"><Input value={data.database} placeholder="app_test" onChange={(e) => set("database", e.target.value)} /></Field>
            <Field label="Username"><Input value={data.username} placeholder="qa" onChange={(e) => set("username", e.target.value)} /></Field>
            <Field label="Password"><PasswordInput value={data.password} onChange={(v) => set("password", v)} /></Field>
            <Checkbox checked={data.ssl} onChange={(v) => set("ssl", v)}>Pakai SSL/TLS</Checkbox>
          </>
        )}
        <ConnectionTest workflowId={workflowId} nodeId={nodeId} data={data} />
        <Checkbox checked={data.readOnly} onChange={(v) => set("readOnly", v)}>
          <b>Hanya baca</b>: tolak INSERT/UPDATE/DELETE, dan kunci sesi database ke mode read-only
        </Checkbox>
        {!data.readOnly && <Hint tone="danger">Hanya baca dimatikan: query bisa mengubah atau menghapus data. Pakai database uji, jangan database production.</Hint>}
      </Section>

      <Section title="Query (dijalankan berurutan)" actions={<CollapseAll items={data.queries} onChange={queries.collapseAll} />}>
        {data.queries.map((q, i) => (
          <ItemCard key={i} title={`Query ${i + 1}`} accent={databaseMeta.color} onMove={(dir) => queries.move(i, dir)} onRemove={() => queries.remove(i)} collapsed={isCollapsed(q)} onToggle={() => queries.toggle(i)} drag={{ group: "queries", index: i, onMove: queries.moveTo }} summary={summarize.query(q)}>
            <QueryItem q={q} index={i} readOnly={data.readOnly} edit={(patch) => queries.edit(i, patch)} />
          </ItemCard>
        ))}
        <Button onClick={() => queries.add({ sql: "", check: "none", column: "", expect: "" })}>+ Query</Button>
      </Section>

      <Section title="Simpan hasil SELECT terakhir">
        <Field group>
          <Segmented value={data.saveAs || "none"} options={[["none", "Tidak"], ["csv", "CSV"], ["xlsx", "XLSX"]]} onChange={(v) => set("saveAs", v)} />
        </Field>
        {data.saveAs !== "none" && (
          <>
            <Field label="Nama file (tanpa ekstensi)"><Input value={data.fileName} placeholder="hasil-query" onChange={(e) => set("fileName", e.target.value)} /></Field>
            <DestinationFields data={data} update={update} />
            <Hint>File ini bisa dipakai kartu berikutnya (Upload / Baca File, sumber: Kartu sebelumnya).</Hint>
          </>
        )}
      </Section>
    </>
  );
}
