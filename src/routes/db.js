// Tes koneksi untuk kartu "Database".
import { Router } from 'express';
import { connect } from '../engine/db.js';
import { getWorkflow, MASK } from '../store.js';

const r = Router();

r.post('/test', async (req, res) => {
  const { workflowId, nodeId, data = {} } = req.body || {};
  const d = { ...data };
  // password di browser hanya berupa ********; ambil yang tersimpan
  if (d.password === MASK) {
    const wf = await getWorkflow(workflowId);
    d.password = wf?.nodes.find((n) => n.id === nodeId)?.data?.password || '';
  }
  const t0 = Date.now();
  let conn;
  try {
    conn = await connect(d);
    const version = String(await conn.version()).split(' on ')[0].slice(0, 120);
    res.json({ ok: true, ms: Date.now() - t0, version });
  } catch (e) {
    res.status(400).json({ error: e.message || String(e) });
  } finally {
    if (conn) await Promise.resolve(conn.close()).catch(() => {});
  }
});

export default r;
