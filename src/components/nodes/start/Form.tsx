import { useState } from "react";
import { CheckCircle2, Loader2, Search, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { parseCaseIds } from "@/shared/testrail";
import { useEditor } from "@/stores/editor";
import { NameField } from "../shared/NameField";
import type { NodeFormProps } from "../types";

type Lookup = { cases: { id: number; title: string; ok: boolean; error?: string }[]; invalid: string[] };

export function StartForm({ data, update }: NodeFormProps<"start">) {
  // TestRail yang berlaku untuk file ini (diatur di file, folder, atau project-nya)
  const scope = useEditor((s) => `w:${s.workflow.id}`);
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<Lookup | null>(null);
  const [error, setError] = useState("");
  const parsed = parseCaseIds(data.testrailCases);

  async function check() {
    setChecking(true);
    setError("");
    try {
      setFound(await api.testrail.cases(scope, data.testrailCases || ""));
    } catch (e) {
      setFound(null);
      setError((e as Error).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <NameField data={data} update={update} />
      <Hint>Tekan ▶ di kartu ini untuk menjalankan semua kartu yang tersambung dengannya.</Hint>

      <Section
        title="TestRail"
        actions={
          parsed.ids.length > 0 && (
            <Button size="sm" onClick={check} disabled={checking} title="Tampilkan judul case dari TestRail">
              {checking ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
              Cek case
            </Button>
          )
        }
      >
        <Field label="Case TestRail" hint="ID test case yang diwakili alur ini, pisahkan dengan koma. Contoh: C4076, C4077">
          <Input
            value={data.testrailCases ?? ""}
            placeholder="C4076"
            onChange={(e) => {
              const v = e.target.value;
              update((d) => void (d.testrailCases = v));
              setFound(null);
            }}
          />
        </Field>
        {parsed.invalid.length > 0 && <Hint tone="danger">Bukan case ID: {parsed.invalid.join(", ")} (contoh yang benar: C4076)</Hint>}
        {error && <Hint tone="danger">{error}</Hint>}
        {found && (
          <ul className="-mt-1 mb-3 space-y-1 text-[12.5px]">
            {found.cases.map((c) => (
              <li key={c.id} className="flex items-start gap-1.5">
                {c.ok ? <CheckCircle2 className="mt-0.5 size-3.5 flex-none text-success" /> : <XCircle className="mt-0.5 size-3.5 flex-none text-danger" />}
                <span>
                  <b>C{c.id}</b> {c.ok ? c.title : <span className="text-danger">{c.error}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {parsed.ids.length > 0 && (
          <Checkbox checked={data.testrailSend !== false} onChange={(v) => update((d) => void (d.testrailSend = v))}>
            Kirim hasil ke TestRail otomatis setelah run (LULUS / GAGAL untuk semua case di atas)
          </Checkbox>
        )}
        {parsed.ids.length === 0 && <Hint>Kosongkan kalau alur ini tidak perlu dilaporkan ke TestRail. Koneksi diatur lewat tombol TestRail di toolbar.</Hint>}
      </Section>
    </>
  );
}
