// Klien API untuk browser. Semua request ke route handler di src/app/api.
import type { ProjectSummary, RepoItem, RepoSettings, SettingOrigin, TestRailSent, TestRailSettings, Workflow, WorkflowSummary } from "@/shared/types";
import type { RepoDocument } from "@/shared/repo-content";

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(url, {
    ...init,
    headers: init.body && !isForm ? { "Content-Type": "application/json", ...init.headers } : init.headers,
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let code: string | undefined;
    try {
      const data = await res.json();
      message = data.error || message;
      code = data.code;
    } catch {}
    // code: penanda galat yang ditangani khusus oleh UI (misal REPORT_DIR_MISSING)
    throw Object.assign(new Error(message), { code, status: res.status });
  }
  return (res.status === 204 ? null : res.json()) as T;
}

const send = (body: unknown) => JSON.stringify(body);

/** Event browser: run ditolak karena folder report belum ditentukan → toolbar membuka dialog Report. */
export const NEED_REPORT_FOLDER = "qanvas:need-report-folder";
/**
 * ?project=… untuk route yang bekerja per tingkat: id project, f:<project>:<folder>, atau w:<id file>.
 * Tingkat yang tidak mengatur sendiri memakai pengaturan induknya.
 */
const pq = (project: string, sep: "?" | "&" = "?") => `${sep}project=${encodeURIComponent(project)}`;

export const api = {
  listWorkflows: () => request<WorkflowSummary[]>("/api/workflows"),
  createWorkflow: (wf: Partial<Workflow>) => request<Workflow>("/api/workflows", { method: "POST", body: send(wf) }),
  saveWorkflow: (wf: Workflow) => request<Workflow>(`/api/workflows/${wf.id}`, { method: "PUT", body: send(wf) }),
  deleteWorkflow: (id: string) => request<null>(`/api/workflows/${id}`, { method: "DELETE" }),
  /** dari Explorer: ganti nama dan/atau pindah folder (project tetap) */
  patchWorkflow: (id: string, patch: { name?: string; folder?: string }) =>
    request<Workflow>(`/api/workflows/${id}`, { method: "PATCH", body: send(patch) }),
  runWorkflow: (id: string, startId?: string) =>
    request<{ runId: string }>(`/api/workflows/${id}/run`, { method: "POST", body: JSON.stringify({ startId }) }),
  runEventsUrl: (runId: string) => `/api/runs/${runId}/events`,
  stopRun: (runId: string) => request<{ stopped: boolean }>(`/api/runs/${runId}/stop`, { method: "POST" }),

  uploadFile(file: File) {
    const form = new FormData();
    form.append("file", file);
    return request<{ fileId: string; fileName: string; size: number }>("/api/uploads", { method: "POST", body: form });
  },
  previewData: (data: unknown, vars: Record<string, unknown> = {}, counts: Record<string, number> = {}) =>
    request<{ headers: string[]; rows: unknown[][]; seed: number; badRows: number[]; sources: { name: string; count: number | null }[]; notes: string[] }>(
      "/api/generate/preview",
      { method: "POST", body: send({ data, vars, counts }) },
    ),
  getWorkflow: (id: string) => request<Workflow>(`/api/workflows/${id}`),

  projects: {
    list: () => request<ProjectSummary[]>("/api/projects"),
    create: (name: string) => request<ProjectSummary>("/api/projects", { method: "POST", body: send({ name }) }),
    rename: (id: string, name: string) => request<ProjectSummary>(`/api/projects/${id}`, { method: "PUT", body: send({ name }) }),
    remove: (id: string) => request<null>(`/api/projects/${id}`, { method: "DELETE" }),
    // folder (subproject) di dalam project
    createFolder: (id: string, path: string) => request<{ path: string }>(`/api/projects/${id}/folders`, { method: "POST", body: send({ path }) }),
    renameFolder: (id: string, from: string, to: string) =>
      request<{ path: string }>(`/api/projects/${id}/folders`, { method: "PATCH", body: send({ from, to }) }),
    deleteFolder: (id: string, path: string) => request<null>(`/api/projects/${id}/folders?path=${encodeURIComponent(path)}`, { method: "DELETE" }),
  },

  // TestRail: koneksi per project, judul case untuk kartu Start, kirim (ulang) hasil run
  testrail: {
    settings: (project: string) => request<TestRailSettings>(`/api/testrail/config${pq(project)}`),
    save: (project: string, s: Partial<TestRailSettings> & { reuseKeyFrom?: string; inherit?: boolean }) =>
      request<TestRailSettings>(`/api/testrail/config${pq(project)}`, { method: "PUT", body: send(s) }),
    test: (project: string, s: Partial<TestRailSettings> & { reuseKeyFrom?: string; inherit?: boolean }) =>
      request<TestRailTestResult>(`/api/testrail/test${pq(project)}`, { method: "POST", body: send(s) }),
    cases: (project: string, ids: string) =>
      request<{ cases: { id: number; title: string; ok: boolean; error?: string }[]; invalid: string[] }>(
        `/api/testrail/cases?ids=${encodeURIComponent(ids)}${pq(project, "&")}`,
      ),
    send: (runId: string) => request<TestRailSent & { notes: { level: string; msg: string }[] }>("/api/testrail/send", { method: "POST", body: send({ run: runId }) }),
  },

  // semua fungsi repo bekerja untuk satu project (koneksi repo milik project itu)
  repo: {
    settings: (project: string) => request<RepoSettings>(`/api/repo/config${pq(project)}`),
    saveSettings: (project: string, s: Partial<RepoSettings> & { reuseTokenFrom?: string; inherit?: boolean }) =>
      request<RepoSettings>(`/api/repo/config${pq(project)}`, { method: "PUT", body: send(s) }),
    test: (project: string, s: Partial<RepoSettings> & { reuseTokenFrom?: string; inherit?: boolean }) =>
      request<{ user: string; project: string; url: string; defaultBranch: string; scenarios: number; empty: boolean; missingBranch: string | null }>(`/api/repo/test${pq(project)}`, { method: "POST", body: send(s) }),
    status: (project: string) => request<{ settings: RepoSettings; project: { name: string; url: string } | null; items: RepoItem[] }>(`/api/repo/status${pq(project)}`),
    local: (id: string) => request<{ configured: boolean; state: "official" | "draft" | "unlinked"; label: string }>(`/api/repo/local?id=${encodeURIComponent(id)}`),
    diff: (id: string) =>
      request<{ path: string; official: boolean; mine: string[]; theirs: string[]; before: RepoDocument | null; after: RepoDocument; officialLabel: string }>(
        `/api/repo/diff?id=${encodeURIComponent(id)}`,
      ),
    proposals: (project: string) =>
      request<{ branch: string; items: RepoProposal[] }>(`/api/repo/proposals${pq(project)}`),
    proposal: (project: string, iid: number, path: string) =>
      request<{ iid: number; title: string; author: string; url: string; state: string; path: string; before: RepoDocument | null; after: RepoDocument | null; officialLabel: string }>(
        `/api/repo/proposal?iid=${iid}&path=${encodeURIComponent(path)}${pq(project, "&")}`,
      ),
    pull: (p: { id?: string; path?: string; project?: string; force?: boolean; keepCopy?: boolean }) =>
      request<{ needConfirm?: boolean; changes?: string[]; workflow?: string; copy?: string; versionLabel?: string }>("/api/repo/pull", { method: "POST", body: send(p) }),
    submit: (p: { id: string; title?: string; note?: string }) =>
      request<{ nothing?: boolean; message?: string; mr?: { iid: number; url: string }; updated?: boolean }>("/api/repo/submit", { method: "POST", body: send(p) }),
  },
  testDb: (workflowId: string, nodeId: string, data: unknown) =>
    request<{ ok: true; ms: number; version: string }>("/api/db/test", { method: "POST", body: send({ workflowId, nodeId, data }) }),

  // buka folder / file dari komputer (tersambung langsung: perubahan ditulis ke file aslinya)
  disk: {
    openFolder: (path: string) => request<ProjectSummary & { existed: boolean }>("/api/disk/open-folder", { method: "POST", body: send({ path }) }),
    openFile: (path: string) => request<{ id: string; existed: boolean }>("/api/disk/open-file", { method: "POST", body: send({ path }) }),
    closeFile: (id: string) => request<{ ok: boolean }>("/api/disk/close-file", { method: "POST", body: send({ id }) }),
    browse: (path?: string) =>
      request<BrowseResult & { files: { name: string; path: string }[] }>(`/api/disk/browse?files=1${path !== undefined ? `&path=${encodeURIComponent(path)}` : ""}`),
    mkdir: (path: string, name: string) => request<{ path: string }>("/api/disk/browse", { method: "POST", body: send({ path, name }) }),
  },

  // folder tujuan report (per project / folder / file) & daftar report project-nya
  reports: {
    list: (scope: string) => request<{ settings: ReportSettings; runs: ReportRun[] }>(`/api/reports${pq(scope)}`),
    /** archiveDir null = kembali ikut induk */
    saveConfig: (scope: string, archiveDir: string | null) =>
      request<ReportSettings>(`/api/reports${pq(scope)}`, { method: "PUT", body: send(archiveDir === null ? { inherit: true } : { archiveDir }) }),
    save: (runId: string) => request<{ path: string; files: string[] }>(`/api/reports/${runId}/save`, { method: "POST" }),
    browse: (path?: string) =>
      request<BrowseResult>(`/api/reports/browse${path !== undefined ? `?path=${encodeURIComponent(path)}` : ""}`),
  },
};

export interface BrowseResult {
  path: string;
  home: string;
  parent: string | null;
  dirs: { name: string; path: string }[];
  roots: string[];
  sep: string;
}

export interface ReportRun {
  id: string;
  workflowName: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  files: string[];
  dir: string | null;
  inArchive: boolean;
  /** case TestRail yang ditautkan di kartu Start run ini */
  testrailCases: number[];
  /** sudah dikirim ke TestRail? */
  testrail: TestRailSent | null;
}

export interface TestRailTestResult {
  user: string;
  projects: { id: number; name: string; suiteMode: number }[];
  project: { id: number; name: string; suiteMode: number; url: string } | null;
  suites: { id: number; name: string }[];
  run: { id: number; name: string; completed: boolean; projectId: number; url: string } | null;
}

export interface RepoProposal {
  iid: number;
  title: string;
  author: string;
  url: string;
  branch: string;
  updatedAt: string | null;
  draft: boolean;
  files: { path: string; oldPath: string; status: "added" | "removed" | "changed" | "renamed" }[];
}

/** Folder report yang berlaku di sebuah tingkat, beserta asalnya. */
export type ReportSettings = { archiveDir: string } & SettingOrigin;
