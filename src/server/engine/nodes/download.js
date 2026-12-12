// Kartu "Download File": ambil file dari server lewat SFTP / FTP / FTPS / HTTP.
// File disimpan di folder hasil run (bisa diunduh dari log) atau di folder lokal pilihan.
// File terakhir yang diunduh bisa dipakai kartu Upload berikutnya (sumber: "Kartu sebelumnya").
import fs from 'node:fs/promises';
import path from 'node:path';
import SftpClient from 'ssh2-sftp-client';
import { Client as FtpClient } from 'basic-ftp';

export default async function download(node, ctx, shared) {
  const d = node.data;
  const protocol = d.protocol || 'sftp';
  const password = d.password || '';
  if (password.startsWith('enc:')) throw new Error('Password kartu ini tersimpan dalam format lama, isi ulang password di kartu');

  const source = protocol === 'http' ? new URL(d.host).pathname : d.remoteFile;
  const name = decodeURIComponent(path.posix.basename(source || '')) || 'download.bin';
  const destDir = d.dest === 'folder' ? path.resolve(d.localPath) : ctx.runDir;
  await fs.mkdir(destDir, { recursive: true });
  const local = path.join(destDir, name);

  if (protocol === 'sftp') {
    ctx.log('info', `SFTP ${d.username}@${d.host}:${d.port || 22} ← ${d.remoteFile}`);
    const c = new SftpClient();
    try {
      await c.connect({ host: d.host, port: Number(d.port) || 22, username: d.username, password, readyTimeout: 20000 });
      if (!(await c.exists(d.remoteFile))) throw new Error(`File "${d.remoteFile}" tidak ada di server`);
      await c.fastGet(d.remoteFile, local);
    } finally {
      await c.end().catch(() => {});
    }
  } else if (protocol === 'ftp' || protocol === 'ftps') {
    ctx.log('info', `${protocol.toUpperCase()} ${d.username}@${d.host}:${d.port || 21} ← ${d.remoteFile}`);
    const c = new FtpClient(30000);
    try {
      await c.access({ host: d.host, port: Number(d.port) || 21, user: d.username, password, secure: protocol === 'ftps' });
      try {
        await c.downloadTo(local, d.remoteFile);
      } catch (e) {
        await fs.rm(local, { force: true }); // jangan tinggalkan file kosong
        throw new Error(`Gagal mengambil "${d.remoteFile}": ${e.message}`);
      }
    } finally {
      c.close();
    }
  } else if (protocol === 'http') {
    ctx.log('info', `HTTP GET ${d.host}`);
    const headers = d.username ? { Authorization: 'Basic ' + Buffer.from(`${d.username}:${password}`).toString('base64') } : {};
    const res = await fetch(d.host, { headers });
    if (!res.ok) throw new Error(`Server membalas HTTP ${res.status}`);
    await fs.writeFile(local, Buffer.from(await res.arrayBuffer()));
  } else {
    throw new Error(`Protokol "${protocol}" tidak didukung`);
  }

  const { size } = await fs.stat(local);
  shared.lastFile = { path: local, name };
  const where = d.dest === 'folder' ? local : `/runs/${ctx.runId}/${encodeURIComponent(name)}`;
  ctx.log('ok', `Tersimpan (${(size / 1024).toFixed(1)} KB): ${where}`);
}
