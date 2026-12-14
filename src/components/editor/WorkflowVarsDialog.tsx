"use client";
// Jendela "Variabel workflow": variabel yang berlaku untuk semua kartu sejak awal run,
// dengan nilai berbeda per profil lingkungan (DEV/SIT/UAT) dan pilihan rahasia.
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { BUILTIN_VARS, varProblems, type WorkflowVar } from "@/shared/wfvars";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useEditor } from "@/stores/editor";

const MASK = "********";

export function WorkflowVarsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workflow = useEditor((s) => s.workflow);
  const setVarsConfig = useEditor((s) => s.setVarsConfig);
  const [vars, setVars] = useState<WorkflowVar[]>(() => structuredClone(workflow.vars ?? []));
  const [profiles, setProfiles] = useState<string[]>(() => [...(workflow.profiles ?? [])]);
  const [newProfile, setNewProfile] = useState("");

  const problems = varProblems(vars);
  const editVar = (i: number, patch: Partial<WorkflowVar>) => setVars((v) => v.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const editValue = (i: number, profile: string | null, value: string) =>
    setVars((v) => v.map((x, k) => (k !== i ? x : profile === null ? { ...x, value } : { ...x, values: { ...x.values, [profile]: value } })));

  function addProfile() {
    const name = newProfile.trim();
    if (!name || profiles.includes(name)) return;
    setProfiles([...profiles, name]);
    setNewProfile("");
  }
  function removeProfile(name: string) {
    setProfiles(profiles.filter((p) => p !== name));
    setVars((v) => v.map((x) => ({ ...x, values: Object.fromEntries(Object.entries(x.values ?? {}).filter(([k]) => k !== name)) })));
  }
  function save() {
    const cleaned = vars.map((v) => ({ ...v, name: v.name.trim() }));
    setVarsConfig({ vars: cleaned, profiles, profile: profiles.includes(workflow.profile ?? "") ? workflow.profile : "" });
    onClose();
  }

  const cols = `minmax(140px,1fr) minmax(180px,1.4fr) ${profiles.map(() => "minmax(150px,1fr)").join(" ")} 64px 32px`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Variabel workflow"
      footer={
        <>
          {problems.length > 0 && <span className="mr-auto text-[12.5px] text-danger">{problems[0]}</span>}
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={save} disabled={problems.length > 0}>Simpan</Button>
        </>
      }
    >
      <div className="min-h-0 space-y-4 overflow-auto">
        <p className="text-[12.5px] text-muted">
          Berlaku untuk semua kartu sejak awal run, tanpa perlu disambung. Pakai dengan <code className="font-mono text-ink">{"{{nama}}"}</code>, boleh dengan format, misal{" "}
          <code className="font-mono text-ink">{"{{folder_tujuan}}/{{hari_ini|tanggal:YYYYMMDD}}"}</code>. Nilai boleh memakai variabel bawaan dan variabel di atasnya.
        </p>

        <section>
          <h3 className="mb-1.5 text-[12px] font-semibold text-muted">Profil lingkungan (opsional)</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {profiles.map((p) => (
              <span key={p} className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas py-0.5 pl-2.5 pr-1 text-[12.5px]">
                {p}
                <button type="button" onClick={() => removeProfile(p)} className="grid size-5 place-items-center rounded-full text-muted hover:text-danger" aria-label={`Hapus profil ${p}`}>
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <Input className="h-8 w-40" value={newProfile} placeholder="misal UAT" aria-label="Nama profil baru" onChange={(e) => setNewProfile(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addProfile()} />
            <Button className="h-8" onClick={addProfile} disabled={!newProfile.trim()}><Plus className="size-3.5" />Profil</Button>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">
            Setiap profil boleh punya nilai sendiri; kalau dikosongkan, nilai bawaan yang dipakai. Profil yang dipakai saat run dipilih di toolbar.
          </p>
        </section>

        <section>
          <div className="overflow-x-auto rounded-lg border border-line">
            <div className="grid min-w-fit gap-2 bg-canvas px-2.5 py-1.5 text-[11.5px] font-semibold text-muted" style={{ gridTemplateColumns: cols }}>
              <span>Nama</span>
              <span>Nilai bawaan</span>
              {profiles.map((p) => <span key={p}>Nilai di {p}</span>)}
              <span>Rahasia</span>
              <span />
            </div>
            {vars.length === 0 && <p className="border-t border-line px-2.5 py-3 text-[12.5px] text-muted">Belum ada variabel.</p>}
            {vars.map((v, i) => (
              <div key={i} className="grid min-w-fit items-center gap-2 border-t border-line px-2.5 py-1.5" style={{ gridTemplateColumns: cols }}>
                <Input mono className="h-8" value={v.name} placeholder="folder_tujuan" aria-label={`Nama variabel ${i + 1}`} onChange={(e) => editVar(i, { name: e.target.value })} />
                <Input
                  mono
                  className="h-8"
                  type={v.secret ? "password" : "text"}
                  value={v.value}
                  placeholder={v.secret ? "" : "misal /home/deploy/incoming"}
                  aria-label={`Nilai bawaan ${v.name || i + 1}`}
                  onFocus={(e) => v.secret && v.value === MASK && e.target.select()}
                  onChange={(e) => editValue(i, null, e.target.value)}
                />
                {profiles.map((p) => (
                  <Input
                    key={p}
                    mono
                    className="h-8"
                    type={v.secret ? "password" : "text"}
                    value={v.values?.[p] ?? ""}
                    placeholder="= bawaan"
                    aria-label={`Nilai ${v.name || i + 1} di ${p}`}
                    onChange={(e) => editValue(i, p, e.target.value)}
                  />
                ))}
                <label className="flex justify-center">
                  <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={!!v.secret} onChange={(e) => editVar(i, { secret: e.target.checked })} aria-label={`Rahasia ${v.name || i + 1}`} />
                </label>
                <button type="button" onClick={() => setVars(vars.filter((_, k) => k !== i))} className="grid size-8 place-items-center rounded text-muted hover:text-danger" aria-label={`Hapus variabel ${v.name || i + 1}`}>
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <Button className="mt-2" onClick={() => setVars([...vars, { name: "", value: "", values: {}, secret: false }])}><Plus className="size-3.5" />Variabel</Button>
          <p className="mt-1 text-[11.5px] text-muted">Rahasia: tidak dikirim ke browser, tidak ikut Export, dan disamarkan di log (misal password SFTP).</p>
        </section>

        <section>
          <h3 className="mb-1.5 text-[12px] font-semibold text-muted">Variabel bawaan (selalu ada)</h3>
          <div className="grid gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-2">
            {BUILTIN_VARS.map((b) => (
              <div key={b.name} className="min-w-0">
                <code className="font-mono text-accent">{`{{${b.name}}}`}</code> <span className="text-muted">{b.desc}, misal {b.example}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Dialog>
  );
}
