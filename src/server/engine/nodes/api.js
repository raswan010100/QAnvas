// Kartu "Hit API": kirim request HTTP lalu simpan bagian respons ke variabel.
import { jsonGet, preview } from '../vars.js';

const short = (s, n = 300) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const kb = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

function buildRequest(d) {
  const headers = new Headers();
  for (const h of d.headers || []) if (String(h.key || '').trim()) headers.set(h.key.trim(), h.value ?? '');

  if (d.authType === 'basic') headers.set('Authorization', 'Basic ' + Buffer.from(`${d.username}:${d.password || ''}`).toString('base64'));
  if (d.authType === 'bearer') headers.set('Authorization', `Bearer ${d.token}`);

  let body;
  if (!['GET', 'HEAD'].includes(d.method)) {
    if (d.bodyType === 'json' && String(d.body || '').trim()) {
      try {
        body = JSON.stringify(JSON.parse(d.body)); // pastikan JSON valid setelah {{variabel}} disisipkan
      } catch (e) {
        throw new Error(`Body JSON tidak valid: ${e.message}`);
      }
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    } else if (d.bodyType === 'form') {
      body = new URLSearchParams((d.form || []).filter((f) => String(f.key || '').trim()).map((f) => [f.key.trim(), f.value ?? ''])).toString();
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/x-www-form-urlencoded');
    } else if (d.bodyType === 'text') {
      body = d.body || '';
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'text/plain; charset=utf-8');
    }
  }
  return { headers, body };
}

function pick(save, res) {
  switch (save.source) {
    case 'status': return res.status;
    case 'time': return res.ms;
    case 'body': return res.text;
    case 'header': {
      const v = res.headers.get(save.path);
      if (v === null) throw new Error(`header "${save.path}" tidak ada di respons`);
      return v;
    }
    case 'json':
      if (res.json === undefined) throw new Error('respons bukan JSON');
      return jsonGet(res.json, save.path);
    default:
      throw new Error(`sumber "${save.source}" tidak dikenal`);
  }
}

export default async function api(node, ctx) {
  const d = node.data;
  const { headers, body } = buildRequest(d);
  const timeout = (Number(d.timeoutSec) || 30) * 1000;
  ctx.log('info', `${d.method} ${d.url}`);

  const t0 = Date.now();
  let r;
  try {
    r = await fetch(d.url, { method: d.method, headers, body, signal: AbortSignal.timeout(timeout), redirect: 'follow' });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Error(`Tidak ada respons dalam ${timeout / 1000} detik`);
    const code = e.cause?.code;
    const host = (() => { try { return new URL(d.url).host; } catch { return d.url; } })();
    if (code === 'ECONNREFUSED') throw new Error(`Tidak bisa terhubung ke ${host}. Pastikan server API berjalan dan URL benar.`);
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') throw new Error(`Host "${host}" tidak ditemukan.`);
    if (/CERT|SSL|TLS/i.test(code || '')) throw new Error(`Sertifikat HTTPS ${host} tidak valid (${code}).`);
    throw new Error(`Request gagal: ${code || e.cause?.message || e.message}`);
  }
  const text = d.method === 'HEAD' ? '' : await r.text();
  const res = { status: r.status, headers: r.headers, text, ms: Date.now() - t0, json: undefined };
  try {
    if (text.trim()) res.json = JSON.parse(text);
  } catch {
    /* bukan JSON */
  }

  ctx.log(r.ok ? 'ok' : 'warn', `  → ${r.status} ${r.statusText} (${res.ms} ms, ${kb(Buffer.byteLength(text))})`);
  if (text) ctx.log('info', `  ${short(text.replace(/\s+/g, ' '))}`);
  if (d.failOnHttpError !== false && r.status >= 400) {
    throw new Error(`Server membalas ${r.status} ${r.statusText}${text ? `: ${short(text.replace(/\s+/g, ' '), 160)}` : ''}`);
  }

  (d.saves || []).forEach((s, i) => {
    let v;
    try {
      v = pick(s, res);
    } catch (e) {
      throw new Error(`Simpan ${i + 1} ({{${s.var}}}): ${e.message}`);
    }
    ctx.setVar(s.var, v);
  });
  if (!(d.saves || []).length) ctx.log('info', `  (respons tidak disimpan ke variabel: ${preview(res.json ?? text, 60)})`);
}
