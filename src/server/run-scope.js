// Scope pengaturan (project › folder › file) untuk sebuah run: file-nya kalau masih ada,
// jadi folder report & TestRail mengikuti lokasi file sekarang. Run lama / file terhapus: project-nya.
import { getWorkflow, isSafeId } from './store.js';

export async function scopeOfRun(run) {
  if (isSafeId(run?.workflowId) && (await getWorkflow(run.workflowId).catch(() => null))) return `w:${run.workflowId}`;
  return isSafeId(run?.project) ? run.project : '';
}
