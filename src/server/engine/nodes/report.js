// Kartu "Generate Report": membuat report hasil run (HTML dan/atau PDF) di folder hasil run.
// Kartu ini selalu dijalankan paling akhir oleh runner, juga saat ada kartu yang gagal,
// jadi report berisi semua kartu: yang lulus, gagal, dan yang tidak sempat dijalankan.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { reportHtml } from '../report-html.js';
import { readReportSettings, reportDirName } from '../../reports.js';

/** Batasi sebuah operasi dengan waktu, supaya akses folder yang bermasalah (mis. izin/TCC di macOS,
 * drive jaringan) tidak pernah menggantung run selamanya. */
function withTimeout(promise, ms, label) {
  let t;
  const timer = new Promise((_, reject) => {
    t = setTimeout(() => reject(new Error(`${label} melewati ${Math.round(ms / 1000)} dtk`)), ms);
  });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}
const FS_TIMEOUT = 12000;

/** Tujuan report: folder arsip pilihan user bila sudah diatur & bisa ditulis, selain itu folder app.
 * Semua akses ke folder tujuan dibatasi waktu agar tidak pernah menggantung node report. */
async function reportTarget(run, ctx) {
  let archiveDir = '';
  try {
    // folder tujuan yang berlaku untuk file ini (diatur di file, folder, atau project-nya)
    ({ archiveDir } = await withTimeout(readReportSettings(run.workflowId ? `w:${run.workflowId}` : run.project), FS_TIMEOUT, 'Baca pengaturan folder arsip'));
  } catch (e) {
    ctx.log('warn', `Tidak bisa membaca pengaturan folder arsip (${e.message}); report disimpan di folder app.`);
    return { dir: ctx.runDir, inArchive: false };
  }
  if (!archiveDir) {
    ctx.log('warn', 'Folder arsip report belum diatur — report disimpan sementara di folder app. Atur folder tujuan di menu Report lalu simpan ulang.');
    return { dir: ctx.runDir, inArchive: false };
  }
  try {
    const st = await withTimeout(fs.stat(archiveDir), FS_TIMEOUT, 'Akses folder arsip');
    if (!st.isDirectory()) throw new Error('bukan folder');
    const dir = path.join(archiveDir, reportDirName(run.workflowName || ctx.runId, ctx.runId, run.finishedAt || run.startedAt));
    await withTimeout(fs.mkdir(dir, { recursive: true }), FS_TIMEOUT, 'Buat subfolder report');
    return { dir, inArchive: true };
  } catch (e) {
    ctx.log('warn', `Folder arsip tidak bisa dipakai (${e.message}) — report disimpan sementara di folder app. Perbaiki di menu Report.`);
    return { dir: ctx.runDir, inArchive: false };
  }
}

/** Tulis file report ke folder tujuan; kalau gagal/timeout dan itu bukan folder app, jatuh ke folder app. */
async function writeReport(outDir, runDir, name, content, label, ctx) {
  try {
    await withTimeout(fs.writeFile(path.join(outDir, name), content), FS_TIMEOUT, `Tulis ${label}`);
    return outDir;
  } catch (e) {
    if (outDir === runDir) throw e;
    ctx.log('warn', `Gagal menulis ${label} ke folder tujuan (${e.message}); dialihkan ke folder app.`);
    await fs.writeFile(path.join(runDir, name), content);
    return runDir;
  }
}

const MAX_IMAGES_MB = 40;

/** Screenshot dari kartu Skenario → data URL, supaya report bisa dibuka tanpa file lain. */
async function loadImages(run, runDir, log) {
  const files = [...new Set(run.results.flatMap((r) => (r.details?.shots || []).map((s) => s.file)))];
  const images = {};
  let total = 0;
  for (const f of files) {
    try {
      const buf = await fs.readFile(path.join(runDir, path.basename(f)));
      total += buf.length;
      if (total > MAX_IMAGES_MB * 1024 * 1024) {
        log('warn', `Screenshot lebih dari ${MAX_IMAGES_MB} MB, sisanya tidak dimasukkan ke report`);
        break;
      }
      images[f] = `data:image/png;base64,${buf.toString('base64')}`;
    } catch {
      /* file tidak ada: report menulis keterangannya */
    }
  }
  return images;
}

export default async function report(node, ctx) {
  const d = node.data;
  const run = ctx.run;
  const title = d.title?.trim() || run.workflowName || 'Report';
  const base = (d.fileName || 'report').trim().replace(/[\\/:*?"<>|]+/g, '-') || 'report';
  const opts = { logs: d.logs !== false, vars: !!d.vars };
  const images = await loadImages(run, ctx.runDir, ctx.log);
  const shown = run.results.filter((r) => r.type !== 'report');
  ctx.log('info', `Report untuk ${shown.length} kartu (status run: ${run.status === 'passed' ? 'LULUS' : 'GAGAL'})`);

  // report ditulis ke folder tujuan pilihan user (bukan folder app), bila sudah diatur
  const { dir: outDir, inArchive } = await reportTarget(run, ctx);
  const openLink = (name) => `/api/reports/${ctx.runId}/file/${encodeURIComponent(name)}`;

  const files = [];
  let savedDir = outDir; // folder tempat report benar-benar ditulis (bisa jatuh ke folder app)
  let inArchiveEff = inArchive;
  if (d.html) {
    const name = `${base}.html`;
    try {
      savedDir = await writeReport(outDir, ctx.runDir, name, reportHtml({ title, run, images, opts: { ...opts, print: false } }), 'HTML', ctx);
      if (savedDir !== outDir) inArchiveEff = false;
      files.push(name);
      ctx.log('ok', `Report HTML: ${openLink(name)}`);
    } catch (e) {
      ctx.log('error', `Gagal membuat report HTML: ${e.message}`);
    }
  }
  if (d.pdf) {
    // PDF dibuat lewat chromium terpisah; beri timeout supaya langkah ini tidak
    // pernah menggantung run (mis. browser gagal start). Kalau gagal, report HTML tetap ada.
    const name = `${base}.pdf`;
    let browser = null;
    try {
      browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || undefined, timeout: 30000 });
      const page = await browser.newPage();
      await page.setContent(reportHtml({ title, run, images, opts: { ...opts, print: true } }), { waitUntil: 'load', timeout: 30000 });
      await page.pdf({
        path: path.join(savedDir, name),
        format: 'A4',
        printBackground: true,
        margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: `<div style="width:100%;font-size:8px;color:#8d96ad;padding:0 12mm;display:flex;justify-content:space-between"><span>${title.replace(/[<>&]/g, '')} · QAnvas</span><span>Halaman <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
        timeout: 30000,
      });
      files.push(name);
      ctx.log('ok', `Report PDF: ${openLink(name)}`);
    } catch (e) {
      const html = files.find((f) => f.endsWith('.html'));
      ctx.log('warn', `Report PDF dilewati: ${e.message.split('\n')[0]}.${html ? ` Report HTML tetap tersedia: ${openLink(html)}` : ''}`);
    } finally {
      await browser?.close().catch(() => {});
    }
  }
  if (inArchiveEff && files.length) ctx.log('info', `Report tersimpan di folder: ${savedDir}`);
  ctx.report?.({ files, dir: inArchiveEff ? savedDir : null, inArchive: inArchiveEff });
}
