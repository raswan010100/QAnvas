// Klien API untuk browser. Semua request ke route handler di src/app/api.
import type { RepoItem, RepoSettings, Workflow, WorkflowSummary } from "@/shared/types";
import type { RepoDocument } from "@/shared/repo-content";

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(url, {
    ...init,
    headers: init.body && !isForm ? { "Content-Type": "application/json", ...init.headers } : init.headers,
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      message = (await res.json()).error || message;
    } catch {}
    throw new Error(message);
  }
  return (res.status === 204 ? null : res.json()) as T;
}

const send = (body: unknown) => JSON.stringify(body);

export const api = {
  listWorkflows: () => request<WorkflowSummary[]>("/api/workflows"),
  createWorkflow: (wf: Partial<Workflow>) => request<Workflow>("/api/workflows", { method: "POST", body: send(wf) }),
  saveWorkflow: (wf: Workflow) => request<Workflow>(`/api/workflows/${wf.id}`, { method: "PUT", body: send(wf) }),
  deleteWorkflow: (id: string) => request<null>(`/api/workflows/${id}`, { method: "DELETE" }),
  runWorkflow: (id: string, startId?: string) =>
    request<{ runId: string }>(`/api/workflows/${id}/run`, { method: "POST", body: JSON.stringify({ startId }) }),
  runEventsUrl: (runId: string) => `/api/runs/${runId}/events`,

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

  repo: {
    settings: () => request<RepoSettings>("/api/repo/config"),
    saveSettings: (s: Partial<RepoSettings>) => request<RepoSettings>("/api/repo/config", { method: "PUT", body: send(s) }),
    test: (s: Partial<RepoSettings>) =>
      request<{ user: string; project: string; url: string; defaultBranch: string; scenarios: number; empty: boolean; missingBranch: string | null }>("/api/repo/test", { method: "POST", body: send(s) }),
    status: () => request<{ settings: RepoSettings; project: { name: string; url: string } | null; items: RepoItem[] }>("/api/repo/status"),
    local: (id: string) => request<{ configured: boolean; state: "official" | "draft" | "unlinked"; label: string }>(`/api/repo/local?id=${encodeURIComponent(id)}`),
    diff: (id: string) =>
      request<{ path: string; official: boolean; mine: string[]; theirs: string[]; before: RepoDocument | null; after: RepoDocument; officialLabel: string }>(
        `/api/repo/diff?id=${encodeURIComponent(id)}`,
      ),
    proposals: () =>
      request<{ branch: string; items: RepoProposal[] }>("/api/repo/proposals"),
    proposal: (iid: number, path: string) =>
      request<{ iid: number; title: string; author: string; url: string; state: string; path: string; before: RepoDocument | null; after: RepoDocument | null; officialLabel: string }>(
        `/api/repo/proposal?iid=${iid}&path=${encodeURIComponent(path)}`,
      ),
    pull: (p: { id?: string; path?: string; force?: boolean; keepCopy?: boolean }) =>
      request<{ needConfirm?: boolean; changes?: string[]; workflow?: string; copy?: string; versionLabel?: string }>("/api/repo/pull", { method: "POST", body: send(p) }),
    submit: (p: { id: string; title?: string; note?: string }) =>
      request<{ nothing?: boolean; message?: string; mr?: { iid: number; url: string }; updated?: boolean }>("/api/repo/submit", { method: "POST", body: send(p) }),
  },
  testDb: (workflowId: string, nodeId: string, data: unknown) =>
    request<{ ok: true; ms: number; version: string }>("/api/db/test", { method: "POST", body: send({ workflowId, nodeId, data }) }),
};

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
