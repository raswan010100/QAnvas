import { Field, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DestinationFields } from "../shared/DestinationFields";
import { NameField } from "../shared/NameField";
import { ServerFields } from "../shared/ServerFields";
import type { NodeFormProps } from "../types";

export function DownloadForm({ data, update }: NodeFormProps<"download">) {
  return (
    <>
      <NameField data={data} update={update} />
      <Section title="Sumber (server)">
        <ServerFields data={data} update={update} httpLabel="URL file" httpOptionalAuth />
        {data.protocol !== "http" && (
          <Field label="Path file di server">
            <Input value={data.remoteFile} placeholder="/var/www/logs/app.log" onChange={(e) => update((d) => void (d.remoteFile = e.target.value))} />
          </Field>
        )}
      </Section>
      <Section title="Simpan ke">
        <DestinationFields data={data} update={update} />
      </Section>
    </>
  );
}
