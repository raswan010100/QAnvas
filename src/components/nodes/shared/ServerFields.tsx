// Isian koneksi server (protokol, host, port, username, password) untuk kartu Upload & Download.
import { PROTOCOL_PORTS } from "@/shared/constants";
import type { Protocol } from "@/shared/types";
import { Field, Row } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import type { Update } from "../types";

interface ServerData {
  protocol: Protocol;
  host: string;
  port: number | "";
  username: string;
  password: string;
}

export function ServerFields<D extends ServerData>({ data, update, httpLabel, httpOptionalAuth }: {
  data: D;
  update: Update<D>;
  /** label host saat protokol HTTP */
  httpLabel: string;
  /** username/password opsional untuk HTTP */
  httpOptionalAuth?: boolean;
}) {
  const http = data.protocol === "http";
  const setProtocol = (p: string) =>
    update((d) => {
      // port ikut berganti kalau masih memakai port bawaan
      const defaults = Object.values(PROTOCOL_PORTS) as (number | "")[];
      if (d.port === "" || defaults.includes(Number(d.port) as never)) d.port = PROTOCOL_PORTS[p as Protocol];
      d.protocol = p as Protocol;
    });
  const optional = http && httpOptionalAuth ? " (opsional)" : "";

  return (
    <>
      <Field label="Protokol">
        <Select value={data.protocol} options={["sftp", "ftp", "ftps", "http"]} onValueChange={setProtocol} />
      </Field>
      {http ? (
        <Field label={httpLabel}>
          <Input type="url" value={data.host} placeholder="https://…" onChange={(e) => update((d) => void (d.host = e.target.value))} />
        </Field>
      ) : (
        <Row cols="1fr 90px">
          <Field label="URL / Host">
            <Input value={data.host} placeholder="server.contoh.id" onChange={(e) => update((d) => void (d.host = e.target.value))} />
          </Field>
          <Field label="Port">
            <Input type="number" value={data.port} onChange={(e) => update((d) => void (d.port = e.target.value === "" ? "" : Number(e.target.value)))} />
          </Field>
        </Row>
      )}
      <Field label={`Username${optional}`}>
        <Input value={data.username} placeholder="deploy" onChange={(e) => update((d) => void (d.username = e.target.value))} />
      </Field>
      <Field label={`Password${optional}`}>
        <PasswordInput value={data.password} onChange={(v) => update((d) => void (d.password = v))} />
      </Field>
    </>
  );
}
