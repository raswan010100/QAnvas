// Kartu "Generate Report": membuat report hasil run (HTML dan/atau PDF) di folder hasil run.
// Kartu ini selalu dijalankan paling akhir oleh runner, juga saat ada kartu yang gagal,
// jadi report berisi semua kartu: yang lulus, gagal, dan yang tidak sempat dijalankan.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { reportHtml } from '../report-html.js';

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

  const files = [];
  if (d.html) {
    const name = `${base}.html`;
    await fs.writeFile(path.join(ctx.runDir, name), reportHtml({ title, run, images, opts: { ...opts, print: false } }));
    files.push(name);
    ctx.log('ok', `Report HTML: /runs/${ctx.runId}/${encodeURIComponent(name)}`);
  }
  if (d.pdf) {
    const name = `${base}.pdf`;
    const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || undefined });
    try {
      const page = await browser.newPage();
      await page.setContent(reportHtml({ title, run, images, opts: { ...opts, print: true } }), { waitUntil: 'load' });
      await page.pdf({
        path: path.join(ctx.runDir, name),
        format: 'A4',
        printBackground: true,
        margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: `<div style="width:100%;font-size:8px;color:#8d96ad;padding:0 12mm;display:flex;justify-content:space-between"><span>${title.replace(/[<>&]/g, '')} · QAnvas</span><span>Halaman <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      });
    } finally {
      await browser.close().catch(() => {});
    }
    files.push(name);
    ctx.log('ok', `Report PDF: /runs/${ctx.runId}/${encodeURIComponent(name)}`);
  }
  ctx.report?.({ files });
}
