import { Router } from 'express';
import { listWorkflows, getWorkflow, saveWorkflow, deleteWorkflow, toPublic, newId, isSafeId } from '../store.js';
import { startRun } from '../engine/runner.js';

const r = Router();

r.get('/', async (req, res) => res.json(await listWorkflows()));

r.post('/', async (req, res) => {
  const wf = await saveWorkflow(newId(), req.body || {});
  res.status(201).json(toPublic(wf));
});

r.get('/:id', async (req, res) => {
  const wf = await getWorkflow(req.params.id);
  if (!wf) return res.status(404).json({ error: 'Workflow tidak ditemukan' });
  res.json(toPublic(wf));
});

r.put('/:id', async (req, res) => {
  if (!isSafeId(req.params.id)) return res.status(400).json({ error: 'ID tidak valid' });
  const wf = await saveWorkflow(req.params.id, req.body || {});
  res.json(toPublic(wf));
});

r.delete('/:id', async (req, res) => {
  await deleteWorkflow(req.params.id);
  res.status(204).end();
});

r.post('/:id/run', async (req, res) => {
  const wf = await getWorkflow(req.params.id);
  if (!wf) return res.status(404).json({ error: 'Workflow tidak ditemukan' });
  const run = startRun(wf);
  res.status(202).json({ runId: run.id });
});

export default r;
