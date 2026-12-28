// Susunan HTML report hasil run (dipakai kartu "Generate Report").
// Satu file mandiri: CSS di dalam file, screenshot ditanam sebagai data URL, jadi bisa dibagikan
// tanpa folder lain. Versi `print` dipakai untuk PDF (semua bagian terbuka, tanpa elemen interaktif).

const TYPE_LABEL = {
  start: 'Start', upload: 'Upload File', download: 'Download File', generate: 'Generate File', database: 'Database',
  scenario: 'Skenario', readfile: 'Baca File', verify: 'Verify', api: 'Hit API', job: 'Hit Job', report: 'Generate Report',
  setvar: 'Set Variabel', loop: 'Ulangi',
};
const STATUS = {
  ok: { label: 'Lulus', cls: 'ok' },
  failed: { label: 'Gagal', cls: 'fail' },
  skipped: { label: 'Tidak dijalankan', cls: 'skip' },
  // percobaan kotak Ulangi (mode sampai berhasil) yang gagal lalu diulang
  retried: { label: 'Diulang', cls: 'skip' },
  running: { label: 'Berjalan', cls: 'skip' },
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function duration(ms) {
  if (!ms && ms !== 0) return '-';
  if (ms < 1000) return `${ms} md`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1).replace('.', ',')} dtk`;
  const m = Math.floor(s / 60);
  return `${m} mnt ${Math.round(s % 60)} dtk`;
}

const when = (iso) =>
  iso ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'medium' }) : '-';
const clock = (t) => new Date(t).toLocaleTimeString('id-ID', { hour12: false });

const badge = (status) => {
  const s = STATUS[status] || STATUS.skipped;
  return `<span class="badge ${s.cls}">${s.label}</span>`;
};

/**
 * @param {object} p
 * @param {string} p.title
 * @param {object} p.run       run (results, logs, vars, startedAt, finishedAt, status)
 * @param {Record<string,string>} p.images  file screenshot → data URL
 * @param {{logs:boolean, vars:boolean, print:boolean}} p.opts
 */
export function reportHtml({ title, run, images, opts }) {
  const results = run.results.filter((r) => r.type !== 'report');
  const count = (st) => results.filter((r) => r.status === st).length;
  const verifies = results.map((r) => r.details?.verify).filter(Boolean);
  const condTotal = verifies.reduce((a, v) => a + v.total, 0);
  const condPassed = verifies.reduce((a, v) => a + v.passed, 0);
  const passed = run.status === 'passed';
  const startMs = Date.parse(run.startedAt);
  const endMs = Date.parse(run.finishedAt || new Date().toISOString());
  const failedNames = results.filter((r) => r.status === 'failed').map((r) => r.name);

  const summaryRows = results
    .map(
      (r, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><a href="#kartu-${i + 1}">${esc(r.name)}</a><div class="muted">${esc(TYPE_LABEL[r.type] || r.type)}</div></td>
        <td>${badge(r.status)}</td>
        <td class="num">${r.status === 'skipped' ? '-' : duration(r.ms)}</td>
        <td class="note">${esc(r.error || r.summary || '')}</td>
      </tr>`,
    )
    .join('');

  const sections = results.map((r, i) => cardSection(r, i, run, images, opts)).join('');

  const varsSection =
    opts.vars && Object.keys(run.vars || {}).length
      ? `<section class="card"><h2>Variabel</h2><table class="grid"><thead><tr><th>Nama</th><th>Jenis</th><th>Isi</th></tr></thead><tbody>${Object.entries(run.vars)
          .map(([k, v]) => `<tr><td class="mono">{{${esc(k)}}}</td><td>${esc(v.type)}</td><td class="mono wrap">${esc(v.preview)}</td></tr>`)
          .join('')}</tbody></table></section>`
      : '';

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Report QAnvas</title>
<style>${CSS}</style>
</head>
<body class="${opts.print ? 'print' : ''}">
<main>
  <header class="hero ${passed ? 'ok' : 'fail'}">
    <div>
      <div class="eyebrow">Report pengujian · QAnvas</div>
      <h1>${esc(title)}</h1>
      <div class="meta">Run ${esc(run.id)} · ${when(run.startedAt)}</div>
    </div>
    <div class="verdict">${passed ? 'LULUS' : 'GAGAL'}</div>
  </header>

  <section class="stats">
    <div><b>${results.length}</b><span>kartu</span></div>
    <div class="ok"><b>${count('ok')}</b><span>lulus</span></div>
    <div class="fail"><b>${count('failed')}</b><span>gagal</span></div>
    <div class="skip"><b>${count('skipped')}</b><span>tidak dijalankan</span></div>
    ${condTotal ? `<div><b>${condPassed}/${condTotal}</b><span>kondisi Verify lolos</span></div>` : ''}
    <div><b>${duration(endMs - startMs)}</b><span>durasi</span></div>
  </section>

  <section class="card">
    <h2>Ringkasan</h2>
    <dl class="kv">
      <dt>Workflow</dt><dd>${esc(run.workflowName)}</dd>
      ${run.scenarioVersion ? `<dt>Versi skenario</dt><dd>${esc(run.scenarioVersion.label)}${run.scenarioVersion.path ? ` <span class="muted">(${esc(run.scenarioVersion.path)})</span>` : ''}</dd>` : ''}
      <dt>Mulai</dt><dd>${when(run.startedAt)}</dd>
      <dt>Selesai</dt><dd>${when(run.finishedAt)}</dd>
      <dt>Hasil</dt><dd>${passed ? 'Semua kartu berhasil' : `Gagal di: ${esc(failedNames.join(', ') || 'lihat detail')}`}</dd>
    </dl>
    <table class="grid">
      <thead><tr><th class="num">#</th><th>Kartu</th><th>Status</th><th class="num">Durasi</th><th>Keterangan</th></tr></thead>
      <tbody>${summaryRows}</tbody>
    </table>
  </section>

  ${sections}
  ${varsSection}

  <footer>Dibuat oleh QAnvas · ${when(new Date().toISOString())}</footer>
</main>
</body>
</html>`;
}

function cardSection(r, i, run, images, opts) {
  const parts = [];
  if (r.error) parts.push(`<div class="error"><b>Error:</b> ${esc(r.error)}</div>`);
  else if (r.summary) parts.push(`<div class="error"><b>Gagal:</b> ${esc(r.summary)} (run dilanjutkan)</div>`);

  const v = r.details?.verify;
  if (v) {
    parts.push(`<h3>Kondisi Verify <span class="muted">(${v.passed}/${v.total} lolos · ${v.combine === 'any' ? 'cukup salah satu' : 'semua harus lolos'})</span></h3>
      <table class="grid"><thead><tr><th class="num">#</th><th>Kondisi</th><th>Hasil</th><th>Status</th></tr></thead><tbody>${v.conditions
        .map((c) => `<tr class="${c.ok ? '' : 'row-fail'}"><td class="num">${c.no}</td><td class="mono wrap">${esc(c.label)}</td><td class="mono wrap">${esc(c.actual)}</td><td>${badge(c.ok ? 'ok' : 'failed')}</td></tr>`)
        .join('')}</tbody></table>`);
  }

  const shots = r.details?.shots || [];
  if (shots.length) {
    parts.push(`<h3>Screenshot <span class="muted">(${shots.length})</span></h3><div class="shots">${shots
      .map((s) =>
        images[s.file]
          ? `<figure><img src="${images[s.file]}" alt="${esc(s.label)}"><figcaption>${esc(s.label)}</figcaption></figure>`
          : `<figure class="missing"><figcaption>${esc(s.label)} (file ${esc(s.file)} tidak ditemukan)</figcaption></figure>`,
      )
      .join('')}</div>`);
  }

  // kotak Ulangi: tabel per putaran
  const loop = r.details?.loop;
  if (loop?.iterations?.length) {
    const head = loop.rowVar ? `{{${esc(loop.rowVar)}}}` : '';
    parts.push(`<table class="grid"><thead><tr><th class="num">${loop.mode === 'until' ? 'Percobaan' : 'Putaran'}</th>${head ? `<th>${head}</th>` : ''}<th>Status</th><th class="num">Durasi</th><th>Keterangan</th></tr></thead><tbody>${loop.iterations
      .map(
        (x) =>
          `<tr class="${x.status === 'failed' ? 'row-fail' : ''}"><td class="num">${x.i}</td>${head ? `<td class="mono wrap">${esc(x.label)}</td>` : ''}<td>${badge(x.status)}</td><td class="num">${x.status === 'skipped' ? '-' : duration(x.ms)}</td><td class="wrap">${esc(x.error || '')}</td></tr>`,
      )
      .join('')}</tbody></table>`);
  }

  if (opts.logs) {
    // kartu di dalam kotak Ulangi: hanya log putaran ini
    const logs = run.logs.filter((l) => l.nodeId === r.nodeId && (r.iteration == null || l.iter === r.iteration));
    if (logs.length) {
      const open = opts.print || r.status === 'failed' ? ' open' : '';
      parts.push(`<details${open}><summary>Log (${logs.length} baris)</summary><pre class="log">${logs
        .map((l) => `<span class="lv-${esc(l.level)}">${clock(l.t)}  ${esc(l.msg)}</span>`)
        .join('\n')}</pre></details>`);
    }
  }

  if (r.status === 'skipped') parts.push(`<p class="muted">Kartu ini tidak dijalankan karena run berhenti sebelum sampai ke sini.</p>`);
  if (r.status === 'retried') parts.push(`<p class="muted">Percobaan ini gagal lalu diulang oleh kotak Ulangi (tidak dihitung gagal).</p>`);

  return `<section class="card" id="kartu-${i + 1}">
    <div class="card-head">
      <div><span class="idx">${i + 1}</span><h2>${esc(r.name)}</h2><span class="muted">${esc(TYPE_LABEL[r.type] || r.type)}</span></div>
      <div>${badge(r.status)} <span class="muted">${r.status === 'skipped' ? '' : duration(r.ms)}</span></div>
    </div>
    ${parts.join('\n')}
  </section>`;
}

const CSS = `
:root { --ink:#10131c; --muted:#5b6378; --line:#dfe3ee; --bg:#f4f6fb; --ok:#0e9f6e; --fail:#d92d4a; --skip:#8d96ad; --accent:#1240e0; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:14px/1.5 -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
main { max-width: 1040px; margin: 0 auto; padding: 28px 20px 40px; }
a { color: var(--accent); text-decoration: none; }
.mono { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 12.5px; }
.wrap { word-break: break-word; white-space: pre-wrap; }
.muted { color: var(--muted); font-size: 12.5px; font-weight: 400; }
.hero { display:flex; justify-content:space-between; align-items:center; gap:16px; padding:22px 24px; border-radius:14px; color:#fff; }
.hero.ok { background: linear-gradient(135deg, #0b8a5f, #0e9f6e); }
.hero.fail { background: linear-gradient(135deg, #b4213b, #d92d4a); }
.hero h1 { margin: 2px 0 4px; font-size: 24px; }
.eyebrow { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; opacity: .85; }
.meta { font-size: 12.5px; opacity: .9; }
.verdict { font-size: 28px; font-weight: 800; letter-spacing: .08em; border: 2px solid rgba(255,255,255,.7); border-radius: 10px; padding: 6px 16px; }
.stats { display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin: 16px 0; }
.stats > div { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px 14px; }
.stats b { display:block; font-size: 22px; }
.stats span { color: var(--muted); font-size: 12.5px; }
.stats .ok b { color: var(--ok); } .stats .fail b { color: var(--fail); } .stats .skip b { color: var(--skip); }
.card { background:#fff; border:1px solid var(--line); border-radius:12px; padding: 16px 18px; margin: 14px 0; break-inside: avoid-page; }
.card h2 { display:inline; font-size: 16px; margin: 0 8px 0 0; }
.card > h2 { display:block; margin-bottom: 10px; }
.card h3 { font-size: 14px; margin: 14px 0 6px; }
.card-head { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom: 6px; }
.idx { display:inline-grid; place-items:center; width:22px; height:22px; border-radius:6px; background:var(--bg); color:var(--muted); font-size:12px; margin-right:8px; vertical-align: 2px; }
.kv { display:grid; grid-template-columns: 110px 1fr; gap: 4px 12px; margin: 0 0 12px; }
.kv dt { color: var(--muted); } .kv dd { margin: 0; }
table.grid { width:100%; border-collapse: collapse; font-size: 13px; }
.grid th, .grid td { text-align:left; padding: 7px 8px; border-top: 1px solid var(--line); vertical-align: top; }
.grid th { background: var(--bg); color: var(--muted); font-weight: 600; font-size: 12px; border-top: 0; }
.grid .num { text-align: right; width: 1%; white-space: nowrap; }
.grid .note { color: var(--muted); font-size: 12.5px; max-width: 360px; }
.row-fail td { background: #fdf1f3; }
.badge { display:inline-block; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.badge.ok { background:#e3f6ee; color: var(--ok); } .badge.fail { background:#fde7eb; color: var(--fail); } .badge.skip { background:#eef0f5; color: var(--skip); }
.error { background:#fdf1f3; border:1px solid #f6c5cf; color:#8f1d31; border-radius:8px; padding:8px 10px; margin: 6px 0; word-break: break-word; }
.shots { display:grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.shots figure { margin:0; border:1px solid var(--line); border-radius:10px; overflow:hidden; background: var(--bg); break-inside: avoid; }
.shots img { display:block; width:auto; max-width:100%; height:auto; margin:0 auto; }
.shots figure { display:flex; flex-direction:column; justify-content:space-between; }
.shots figcaption { padding: 6px 10px; font-size: 12.5px; color: var(--muted); background:#fff; border-top:1px solid var(--line); }
details { margin-top: 10px; } summary { cursor: pointer; color: var(--muted); font-size: 13px; }
pre.log { background:#0f1322; color:#d6dbea; border-radius:8px; padding:10px 12px; font: 12px/1.55 ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; margin: 6px 0 0; }
.lv-ok { color:#4ade80; } .lv-error { color:#fb7185; } .lv-warn { color:#fbbf24; }
footer { text-align:center; color: var(--muted); font-size: 12px; margin-top: 24px; }
body.print { background:#fff; }
body.print main { max-width: none; padding: 0; }
body.print .shots { grid-template-columns: repeat(2, 1fr); }
@media print { body { background:#fff; } .card { break-inside: auto; } }
`;
