"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { NameField } from "../shared/NameField";
import { ServerFields } from "../shared/ServerFields";
import type { NodeFormProps } from "../types";

export function UploadForm({ data, update }: NodeFormProps<"upload">) {
  const [uploading, setUploading] = useState<string | null>(null);

  async function onFile(file?: File) {
    if (!file) return;
    setUploading(`Mengunggah ${file.name}…`);
    try {
      const r = await api.uploadFile(file);
      update((d) => Object.assign(d, { fileId: r.fileId, fileName: r.fileName }));
      setUploading(null);
    } catch (e) {
      setUploading(`Gagal: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <NameField data={data} update={update} />
      <Field group label="Sumber file">
        <Segmented
          value={data.source}
          options={[["local", "Komputer"], ["url", "URL"], ["previous", "Kartu sebelumnya"]]}
          onChange={(v) => update((d) => void (d.source = v))}
        />
      </Field>
      {data.source === "local" && (
        <Field label="File" hint={uploading ?? (data.fileId ? `Tersimpan di server: ${data.fileName}` : "Belum ada file")}>
          <Input type="file" onChange={(e) => onFile(e.target.files?.[0])} />
        </Field>
      )}
      {data.source === "url" && (
        <Field label="URL file">
          <Input type="url" value={data.fileUrl} placeholder="https://…/file.zip" onChange={(e) => update((d) => void (d.fileUrl = e.target.value))} />
        </Field>
      )}
      {data.source === "previous" && <Hint>Memakai file terakhir dari kartu Download, Generate, Database, atau Skenario “Klik &amp; download”.</Hint>}

      <Section title="Tujuan (server)">
        <ServerFields data={data} update={update} httpLabel="URL endpoint upload" />
        <Field label={data.protocol === "http" ? 'Path (dikirim sebagai field "path")' : "Folder tujuan"}>
          <Input value={data.remotePath} placeholder="/var/www/uploads/" onChange={(e) => update((d) => void (d.remotePath = e.target.value))} />
        </Field>
      </Section>
    </>
  );
}
