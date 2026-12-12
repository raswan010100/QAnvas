// Menerima file dari kartu "Upload File" (sumber: komputer) dan menyimpannya di data/uploads.
import { Router } from 'express';
import multer from 'multer';
import { dirs, newId } from '../store.js';

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dirs.uploads),
  filename: (req, file, cb) => cb(null, newId()),
});
const maxMb = Number(process.env.MAX_UPLOAD_MB) || 500;
const upload = multer({ storage, limits: { fileSize: maxMb * 1024 * 1024 } });

const r = Router();

r.post('/', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Field "file" wajib diisi' });
  // multer membaca nama file sebagai latin1; ubah ke UTF-8
  const fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  res.status(201).json({ fileId: req.file.filename, fileName, size: req.file.size });
});

export default r;
