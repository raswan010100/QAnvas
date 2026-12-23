"use client";
// Koneksi TestRail: alamat, email + API key, project/suite TestRail, dan ke mana hasil dikirim
// (Test Run baru setiap run, atau Test Run yang sudah disiapkan). Diatur per project, folder, atau file;
// TestRailPanel dipakai di dialog toolbar (tingkat yang berlaku untuk file ini) dan di Pengaturan Explorer.
import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, PlugZap, Unplug } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Hint, Row, Section } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { api, type TestRailTestResult } from "@/lib/api";
import type { TestRailSettings } from "@/shared/types";

type Form = Omit<TestRailSettings, "configured" | "keySources"> & { reuseKeyFrom: string };

const EMPTY: Form = { url: "", user: "", apiKey: "", projectId: "", suiteId: "", runMode: "new", runId: "", runName: "QAnvas", attach: true, reuseKeyFrom: "" };

export function TestRailDialog({ open, onClose, project, projectName }: { open: boolean; onClose: () => void; project: string; projectName: string }) {
  const [origin, setOrigin] = useState<TestRailSettings | null>(null);
  const title = (
    <span className="flex items-center gap-2">
      TestRail
      <span className="rounded-full bg-accent/12 px-2 py-px text-[11.5px] font-medium text-accent" title="Pengaturan TestRail yang berlaku untuk file ini diatur di sini">
        {origin?.owner && origin.ownerLevel !== "project" ? origin.owner : projectName}
      </span>
      {origin?.configured && (
        <span className="inline-flex items-center gap-1 text-xs font-normal text-success">
          <CheckCircle2 className="size-3.5" /> terhubung
        </span>
      )}
    </span>
  );
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={<Button onClick={onClose}>Tutup</Button>}>
      {open && <TestRailPanel scope={project} saveToOwner onLoaded={setOrigin} />}
    </Dialog>
  );
}

/**
 * Form TestRail untuk satu tingkat. scope = tingkat yang dibaca; saveToOwner = simpan ke tingkat yang
 * mengaturnya (dialog toolbar), selain itu simpan ke scope itu sendiri (Pengaturan Explorer).
 */
export function TestRailPanel({
  scope: project,
  saveToOwner = false,
  onLoaded,
  onSaved,
}: {
  scope: string;
  saveToOwner?: boolean;
  onLoaded?: (s: TestRailSettings) => void;
  onSaved?: (s: TestRailSettings) => void;
}) {
  const open = true;
  const [form, setForm] = useState<Form>(EMPTY);
  const [saved, setSaved] = useState<TestRailSettings | null>(null);
  const [check, setCheck] = useState<TestRailTestResult | null>(null);
  const [busy, setBusy] = useState<"load" | "test" | "save" | "off" | null>("load");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api.testrail
      .settings(project)
      .then((s) => {
        if (!alive) return;
        setSaved(s);
        setForm({ ...EMPTY, ...pick(s), reuseKeyFrom: "" });
        onLoaded?.(s);
      })
      .catch((e: Error) => alive && setMsg({ ok: false, text: e.message }))
      .finally(() => alive && setBusy(null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dimuat sekali per tingkat
  }, [open, project]);
  /** tingkat tempat perubahan disimpan */
  const target = saveToOwner ? saved?.ownerScope || project : project;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const norm = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();
  const sources = (saved?.keySources ?? []).filter((x) => x.id !== target && x.url === norm(form.url));
  const reusing = sources.find((x) => x.id === form.reuseKeyFrom);
  const payload = () => (reusing ? { ...form, user: "", apiKey: "" } : { ...form, reuseKeyFrom: "" });

  async function test() {
    setBusy("test");
    setMsg(null);
    try {
      const r = await api.testrail.test(target, payload());
      setCheck(r);
      // satu-satunya suite langsung dipilih
      if (r.project && r.suites.length === 1 && !form.suiteId) set("suiteId", String(r.suites[0].id));
      const runNote = r.run ? (r.run.completed ? ` · Test Run R${r.run.id} sudah DITUTUP` : ` · Test Run R${r.run.id}: ${r.run.name}`) : "";
      setMsg({ ok: !r.run?.completed, text: `Terhubung sebagai ${r.user}${r.project ? ` · project ${r.project.name}` : ` · ${r.projects.length} project tersedia, pilih di bawah`}${runNote}` });
    } catch (e) {
      setCheck(null);
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setMsg(null);
    try {
      const s = await api.testrail.save(target, payload());
      setSaved((old) => ({ ...s, keySources: old?.keySources }));
      setForm({ ...EMPTY, ...pick(s), reuseKeyFrom: "" });
      onSaved?.(s);
      onLoaded?.(s);
      setMsg({ ok: true, text: "Pengaturan TestRail disimpan. Hasil run dikirim untuk kartu Start yang punya Case TestRail." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    setBusy("off");
    setMsg(null);
    try {
      const s = await api.testrail.save(target, { url: "" });
      setSaved((old) => ({ ...s, keySources: old?.keySources }));
      setForm({ ...EMPTY });
      setCheck(null);
      onSaved?.(s);
      onLoaded?.(s);
      setMsg({ ok: true, text: `Koneksi TestRail ${s.owner || "ini"} diputus.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const suiteNeeded = (check?.project?.suiteMode ?? 0) === 3 || (check?.suites.length ?? 0) > 1;
  return (
    <>
      {busy === "load" ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Memuat…</div>
      ) : (
        <div className="overflow-y-auto pr-1">
          <p className="mb-3 rounded-lg bg-accent/8 px-3 py-2 text-[13px]">
            Hasil run dikirim ke TestRail untuk kartu <b>Start</b> yang diisi <b>Case TestRail</b> (misal C4076). Pengaturan ini milik{" "}
            <b>{saveToOwner ? saved?.owner : "tingkat ini"}</b>
            {saved?.ownerLevel !== "file" && " dan berlaku juga untuk file di dalamnya yang tidak mengatur sendiri"}. Subproject atau file tertentu bisa memakai TestRail lain: klik kanan di Explorer › <b>Pengaturan…</b>
          </p>
          {msg && (
            <p role={msg.ok ? "status" : "alert"} className={`mb-3 rounded-lg px-3 py-2 text-[13px] ${msg.ok ? "bg-success/12 text-ink" : "bg-danger/10 text-danger"}`}>
              {msg.text}
            </p>
          )}

          <Section title="Koneksi">
            <Field label="Alamat TestRail" hint="Contoh: https://perusahaan.testrail.io, atau alamat TestRail Server di kantor">
              <Input value={form.url} placeholder="https://perusahaan.testrail.io" onChange={(e) => set("url", e.target.value)} />
            </Field>
            {reusing ? (
              <p className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-[13px]">
                <span className="flex-1">Memakai email & API key dari <b>{reusing.name}</b>.</span>
                <Button size="sm" onClick={() => set("reuseKeyFrom", "")}>Isi sendiri</Button>
              </p>
            ) : (
              <Row>
                <Field label="Email login TestRail">
                  <Input value={form.user} autoComplete="off" placeholder="nama@kantor.co.id" onChange={(e) => set("user", e.target.value)} />
                </Field>
                <Field label="API key" hint="TestRail → My Settings → API Keys">
                  <PasswordInput value={form.apiKey} onChange={(v) => set("apiKey", v)} />
                </Field>
              </Row>
            )}
            {!reusing && sources.length > 0 && (
              <div className="-mt-1 mb-3 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
                Atau pakai email & API key yang sudah tersimpan untuk TestRail yang sama:
                {sources.map((x) => (
                  <Button key={x.id} size="sm" onClick={() => set("reuseKeyFrom", x.id)}>{x.name}</Button>
                ))}
              </div>
            )}
          </Section>

          <Section title="Project TestRail">
            <Row>
              <Field label="Project" hint={check ? undefined : "Tekan “Tes koneksi” untuk memilih dari daftar"}>
                {check?.projects.length ? (
                  <Select value={form.projectId} onValueChange={(v) => setForm((f) => ({ ...f, projectId: v, suiteId: "" }))}>
                    <option value="">— pilih project —</option>
                    {check.projects.map((p) => <option key={p.id} value={String(p.id)}>{p.name} (P{p.id})</option>)}
                  </Select>
                ) : (
                  <Input value={form.projectId} placeholder="ID project, misal 3" onChange={(e) => set("projectId", e.target.value)} />
                )}
              </Field>
              <Field label="Suite" hint={suiteNeeded ? "Project ini punya beberapa suite: pilih suite tempat case berada" : "Kosongkan kalau project hanya punya satu suite"}>
                {check?.suites.length ? (
                  <Select value={form.suiteId} onValueChange={(v) => set("suiteId", v)}>
                    <option value="">— {suiteNeeded ? "pilih suite" : "otomatis"} —</option>
                    {check.suites.map((s) => <option key={s.id} value={String(s.id)}>{s.name} (S{s.id})</option>)}
                  </Select>
                ) : (
                  <Input value={form.suiteId} placeholder="opsional, misal 7" onChange={(e) => set("suiteId", e.target.value)} />
                )}
              </Field>
            </Row>
          </Section>

          <Section title="Kirim hasil ke">
            <Field group label="Test Run">
              <Segmented
                value={form.runMode}
                options={[["new", "Buat Test Run baru setiap run"], ["existing", "Test Run yang sudah ada"]]}
                onChange={(v) => set("runMode", v)}
              />
            </Field>
            {form.runMode === "new" ? (
              <Field label="Awalan nama Test Run" hint="Nama lengkapnya: <awalan> · <nama workflow> · <tanggal jam>">
                <Input value={form.runName} placeholder="QAnvas" onChange={(e) => set("runName", e.target.value)} />
              </Field>
            ) : (
              <Field label="ID Test Run" hint="Misal R123 (lihat di alamat halaman Test Run). Case yang belum ada di run itu ditambahkan otomatis.">
                <Input value={form.runId} placeholder="R123" onChange={(e) => set("runId", e.target.value)} />
              </Field>
            )}
            {check?.run && (
              <Hint tone={check.run.completed ? "danger" : "success"}>
                R{check.run.id}: {check.run.name}
                {check.run.completed ? " — sudah ditutup, hasil tidak bisa dikirim ke sini" : ""}
                {check.run.url && (
                  <a className="ml-1 inline-flex items-center gap-0.5 text-accent" href={check.run.url} target="_blank" rel="noreferrer">
                    buka <ExternalLink className="size-3" />
                  </a>
                )}
              </Hint>
            )}
            <Checkbox checked={form.attach} onChange={(v) => set("attach", v)}>
              Lampirkan report HTML/PDF dan screenshot langkah yang gagal ke hasil di TestRail
            </Checkbox>
          </Section>
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-line bg-panel pt-3">
          {saved?.configured && (
              <Button variant="danger" onClick={disconnect} disabled={!!busy} className="mr-auto">
                {busy === "off" ? <Loader2 className="size-4 animate-spin" /> : <Unplug className="size-4" />}
                Putuskan
              </Button>
            )}
            <Button onClick={test} disabled={!!busy || !form.url.trim()}>
              {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
              Tes koneksi
            </Button>
            <Button variant="primary" onClick={save} disabled={!!busy || !form.url.trim()}>
              {busy === "save" && <Loader2 className="size-4 animate-spin" />}
              Simpan
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/** Nilai form dari pengaturan (tanpa keterangan asal). */
function pick(s: TestRailSettings): Partial<Form> {
  const { url, user, apiKey, projectId, suiteId, runMode, runId, runName, attach } = s;
  return { url, user, apiKey, projectId, suiteId, runMode, runId, runName, attach };
}
