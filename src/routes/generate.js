// Pratinjau data untuk kartu "Generate File" (tanpa membuat file).
import { Router } from 'express';
import { generateData } from '../engine/datagen.js';
import { problems } from '../engine/validate.js';

const r = Router();

r.post('/preview', (req, res) => {
  const d = req.body || {};
  const p = problems({ type: 'generate', data: d }).filter((x) => !/folder tujuan/.test(x));
  if (p.length) return res.status(400).json({ error: p.join(', ') });
  const out = generateData(d, { limit: 8 });
  res.json(out);
});

export default r;
