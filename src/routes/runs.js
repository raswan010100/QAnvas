import { Router } from 'express';
import { runs, getRun } from '../engine/runner.js';
import { isSafeId } from '../store.js';

const r = Router();

r.get('/:id', async (req, res) => {
  const run = isSafeId(req.params.id) && (await getRun(req.params.id));
  if (!run) return res.status(404).json({ error: 'Run tidak ditemukan' });
  res.json(run);
});

// Server-Sent Events: log dan status kartu secara langsung
r.get('/:id/events', async (req, res) => {
  const id = req.params.id;
  const run = isSafeId(id) && (await getRun(id));
  if (!run) return res.status(404).end();

  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  const send = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);

  // kirim ulang yang sudah terjadi
  if (run.events) run.events.forEach(send);
  else {
    for (const log of run.logs || []) send(log);
    for (const [nodeId, status] of Object.entries(run.nodes || {})) send({ type: 'node', nodeId, status });
  }

  const live = runs.get(id);
  if (!live || live.status !== 'running') {
    send({ type: 'done', status: run.status });
    return res.end();
  }
  const onEvent = (ev) => {
    send(ev);
    if (ev.type === 'done') cleanup();
  };
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  function cleanup() {
    clearInterval(ping);
    live.emitter.off('event', onEvent);
    res.end();
  }
  live.emitter.on('event', onEvent);
  req.on('close', cleanup);
});

export default r;
