// Kartu "Upload File": kirim file ke server lewat SFTP / FTP / FTPS / HTTP.
import fs from 'node:fs/promises';
import path from 'node:path';
import SftpClient from 'ssh2-sftp-client';
import { Client as FtpClient } from 'basic-ftp';
import { dirs, isSafeId } from '../../store.js';

async function resolveSource(d, ctx, shared) {
  if (d.source === 'previous') {
    if (!shared.lastFile) throw new Error('Belum ada file dari kartu Download / Generate sebelumnya');
    ctx.log('info', `Pakai file dari kartu sebelumnya: ${shared.lastFile.name}`);
    return shared.lastFile;
  }
  if (d.source === 'url') {
    ctx.log('info', `Unduh file dari ${d.fileUrl}`);
    const res = await fetch(d.fileUrl);
    if (!res.ok) throw new Error(`Gagal mengunduh file (HTTP ${res.status})`);
    const name = decodeURIComponent(path.basename(new URL(d.fileUrl).pathname)) || 'download.bin';
    const p = path.join(ctx.runDir, name);
    await fs.writeFile(p, Buffer.from(await res.arrayBuffer()));
    return { path: p, name };
  }
  if (!isSafeId(d.fileId)) throw new Error('File belum diunggah ke server QA Flow');
  const p = path.join(dirs.uploads, d.fileId);
  await fs.access(p).catch(() => {
    throw new Error(`File "${d.fileName}" tidak ditemukan, unggah ulang di kartu ini`);
  });
  return { path: p, name: d.fileName || d.fileId };
}

export default async function upload(node, ctx, shared) {
  const d = node.data;
  const password = d.password || '';
  if (password.startsWith('enc:')) throw new Error('Password kartu ini tersimpan dalam format lama, isi ulang password di kartu');
  const file = await resolveSource(d, ctx, shared);
  const remoteDir = d.remotePath || '/';
  const protocol = d.protocol || 'sftp';
  ctx.log('info', `${protocol.toUpperCase()} ${d.username}@${d.host}:${d.port || '(default)'} → ${remoteDir}`);

  if (protocol === 'sftp') {
    const c = new SftpClient();
    try {
      await c.connect({ host: d.host, port: Number(d.port) || 22, username: d.username, password, readyTimeout: 20000 });
      if (!(await c.exists(remoteDir))) await c.mkdir(remoteDir, true);
      await c.fastPut(file.path, path.posix.join(remoteDir, file.name));
    } finally {
      await c.end().catch(() => {});
    }
  } else if (protocol === 'ftp' || protocol === 'ftps') {
    const c = new FtpClient(30000);
    try {
      await c.access({
        host: d.host,
        port: Number(d.port) || 21,
        user: d.username,
        password,
        secure: protocol === 'ftps',
      });
      await c.ensureDir(remoteDir); // juga pindah ke folder tsb
      await c.uploadFrom(file.path, file.name);
    } finally {
      c.close();
    }
  } else if (protocol === 'http') {
    // host = URL endpoint penuh yang menerima multipart field "file"
    const form = new FormData();
    form.append('file', new Blob([await fs.readFile(file.path)]), file.name);
    if (remoteDir) form.append('path', remoteDir);
    const res = await fetch(d.host, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${d.username}:${password}`).toString('base64') },
      body: form,
    });
    if (!res.ok) throw new Error(`Server membalas HTTP ${res.status}`);
  } else {
    throw new Error(`Protokol "${protocol}" tidak didukung`);
  }
  ctx.log('ok', `Terkirim: ${file.name}`);
}
