import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDirs, dirs } from './store.js';
import workflows from './routes/workflows.js';
import runs from './routes/runs.js';
import uploads from './routes/uploads.js';
import generate from './routes/generate.js';
import db from './routes/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/runs', express.static(dirs.runs)); // screenshot hasil run

app.use('/api/workflows', workflows);
app.use('/api/runs', runs);
app.use('/api/uploads', uploads);
app.use('/api/generate', generate);
app.use('/api/db', db);
app.get('/api/health', (req, res) => res.json({ ok: true }));

// error handler (Express 5 meneruskan error dari handler async ke sini)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Terjadi kesalahan' });
});

await ensureDirs();
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`QA Flow berjalan di http://localhost:${port}`));
