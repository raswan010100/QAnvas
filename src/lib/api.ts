// Klien API untuk browser. Semua request ke route handler di src/app/api.
import type { Workflow, WorkflowSummary } from "@/shared/types";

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
  testDb: (workflowId: string, nodeId: string, data: unknown) =>
    request<{ ok: true; ms: number; version: string }>("/api/db/test", { method: "POST", body: send({ workflowId, nodeId, data }) }),
};
