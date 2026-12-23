// Kartu "Skenario": buka URL lalu jalankan langkah-langkah berbasis XPath dengan Playwright.
// Semua kartu Skenario dalam satu run memakai browser context yang sama,
// jadi sesi login dari skenario sebelumnya tetap terbawa.
import path from 'node:path';
import { chromium } from 'playwright';
import { ACTIONS, GET_PROPS } from '@/shared/constants';
import { interpolateDeep } from '../vars.js';

/** Jeda antar langkah saat browser ditampilkan, supaya prosesnya sempat terlihat. */
const SPEED_MS = { normal: 0, slow: 500, slower: 1500 };

/**
 * Browser untuk kartu ini. Satu run memakai satu browser; kalau kartu berikutnya minta mode lain
 * (ditampilkan ↔ tersembunyi), browser dibuka ulang dan sesi (cookie, localStorage) dipindahkan,
 * jadi login dari skenario sebelumnya tetap terbawa.
 */
async function browserFor(show, shared, ctx) {
  if (shared.browser && shared.browserShown === show) return shared.context;
  let state;
  if (shared.browser) {
    state = await shared.context.storageState().catch(() => undefined);
    await shared.browser.close().catch(() => {});
    shared.browser = null;
  }
  try {
    shared.browser = await chromium.launch({
      headless: !show,
      executablePath: process.env.BROWSER_PATH || undefined, // opsional: pakai Chrome yang sudah terpasang
    });
  } catch (e) {
    if (show && /display|XServer|headed|DISPLAY/i.test(e.message)) {
      throw new Error('Browser tidak bisa ditampilkan: komputer yang menjalankan QAnvas tidak punya layar. Matikan "Tampilkan browser" di kartu Skenario.');
    }
    throw e;
  }
  shared.browserShown = show;
  // Server uji internal sering memakai sertifikat self-signed / CA internal (net::ERR_CERT_AUTHORITY_INVALID).
  // Bawaan: error sertifikat diabaikan. Set IGNORE_HTTPS_ERRORS=false di .env untuk mewajibkan sertifikat valid.
  const ignoreHTTPSErrors = process.env.IGNORE_HTTPS_ERRORS !== 'false';
  shared.context = await shared.browser.newContext({
    ignoreHTTPSErrors,
    ...(state ? { storageState: state } : {}),
  });
  if (state) ctx.log('info', `Browser dibuka ulang (${show ? 'ditampilkan' : 'tersembunyi'}), sesi login dibawa`);
  return shared.context;
}

export default async function scenario(node, ctx, shared) {
  const d = node.data;
  // HEADLESS=false di .env tetap menampilkan semua skenario (cara lama)
  const show = !!d.show || process.env.HEADLESS === 'false';
  const pause = show ? SPEED_MS[d.speed] ?? 0 : 0;
  const context = await browserFor(show, shared, ctx);
  if (show) ctx.log('info', `Browser ditampilkan${pause ? ` · jeda ${pause / 1000} dtk per langkah` : ''}`);
  const page = await context.newPage();
  if (show) await page.bringToFront().catch(() => {});
  page.setDefaultTimeout(Number(process.env.STEP_TIMEOUT_MS) || 15000);
  // screenshot: "end" = di akhir (bawaan), "each" = setelah setiap langkah, "fail" = hanya saat gagal
  const mode = d.shots || 'end';
  const shots = [];
  /** how: true = satu halaman penuh, false = layar yang terlihat, Locator = elemen itu saja */
  const shot = async (name, label, how = true) => {
    // sorotan elemen (saat browser ditampilkan) tidak ikut masuk screenshot
    if (show) await page.hideHighlight().catch(() => {});
    const file = path.join(ctx.runDir, name);
    const take = typeof how === 'boolean' ? page.screenshot({ path: file, fullPage: how }) : how.screenshot({ path: file });
    const ok = await take.then(() => true, () => false);
    if (ok) {
      shots.push({ file: name, label });
      ctx.report?.({ shots });
    }
  };
  let i = -1;
  try {
    const url = ctx.interp(d.url);
    ctx.log('info', `Buka ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded' });

    for (i = 0; i < d.steps.length; i++) {
      // {{variabel}} disisipkan per langkah, jadi nilai yang baru diambil bisa langsung dipakai
      const s = interpolateDeep(d.steps[i], ctx.vars);
      const loc = s.xpath && s.prop !== 'expr' ? page.locator(`xpath=${s.xpath}`).first() : null;
      // saat ditampilkan: sorot elemen yang akan diproses
      if (show && loc) await loc.highlight().catch(() => {});
      if (pause) await page.waitForTimeout(pause);
      let extra = '';
      switch (s.action) {
        case 'open':
          await page.goto(s.value, { waitUntil: 'domcontentloaded' });
          break;
        case 'click':
          await loc.click();
          break;
        case 'type':
          await loc.fill(s.value);
          break;
        case 'assertVisible':
          await loc.waitFor({ state: 'visible' });
          break;
        case 'assertText':
          try {
            await loc.filter({ hasText: s.value }).waitFor({ state: 'visible' });
          } catch {
            const actual = (await loc.innerText({ timeout: 2000 }).catch(() => '(elemen tidak ditemukan)')).trim();
            throw new Error(`teks "${actual.slice(0, 80)}" tidak mengandung "${s.value}"`);
          }
          break;
        case 'wait':
          await page.waitForTimeout(Number(s.value) || 0);
          break;
        case 'get': {
          let v;
          switch (s.prop) {
            case 'value': v = await loc.inputValue(); break;
            case 'attr': v = await loc.getAttribute(s.attr); break;
            case 'count': v = await page.locator(`xpath=${s.xpath}`).count(); break;
            case 'visible': v = await page.locator(`xpath=${s.xpath}`).first().isVisible(); break;
            case 'enabled': await loc.waitFor({ state: 'attached' }); v = await loc.isEnabled(); break;
            case 'checked': await loc.waitFor({ state: 'attached' }); v = await loc.isChecked(); break;
            case 'expr':
              // ekspresi XPath yang menghasilkan angka/teks, misalnya count(//tr) atau normalize-space(//h1)
              v = await page.evaluate((x) => {
                const r = document.evaluate(x, document, null, XPathResult.ANY_TYPE, null);
                if (r.resultType === XPathResult.NUMBER_TYPE) return r.numberValue;
                if (r.resultType === XPathResult.STRING_TYPE) return r.stringValue;
                if (r.resultType === XPathResult.BOOLEAN_TYPE) return r.booleanValue;
                const n = r.iterateNext();
                return n ? n.textContent.trim() : null;
              }, s.xpath);
              break;
            default: v = (await loc.innerText()).trim();
          }
          ctx.setVar(s.var, v);
          extra = `→ {{${s.var}}}`;
          break;
        }
        case 'style': {
          const v = await loc.evaluate((el) => {
            const cs = getComputedStyle(el);
            return {
              color: cs.color, backgroundColor: cs.backgroundColor, fontWeight: cs.fontWeight, fontSize: cs.fontSize,
              fontStyle: cs.fontStyle, textDecoration: cs.textDecorationLine, textTransform: cs.textTransform,
              fontFamily: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
            };
          });
          ctx.setVar(s.var, v);
          extra = `→ {{${s.var}}}`;
          break;
        }
        case 'table': {
          const v = await loc.evaluate((el) => {
            const table = el.closest('table') || el.querySelector('table') || el;
            const text = (c) => c.innerText.replace(/\s+/g, ' ').trim();
            const all = [...table.querySelectorAll('tr')];
            let headRow = table.querySelector('thead tr') || all.find((r) => r.querySelector('th')) || all[0];
            const columns = headRow ? [...headRow.children].map(text) : [];
            const rows = all.filter((r) => r !== headRow && !r.closest('thead')).map((r) => [...r.children].map(text)).filter((r) => r.length);
            return { columns: columns.map((c, i) => c || `Kolom ${i + 1}`), rows };
          });
          ctx.setVar(s.var, v);
          extra = `→ {{${s.var}}}`;
          break;
        }
        case 'download': {
          const [dl] = await Promise.all([page.waitForEvent('download'), loc.click()]);
          const name = dl.suggestedFilename().replace(/[\\/:*?"<>|]/g, '_') || 'download.bin';
          const file = path.join(ctx.runDir, name);
          await dl.saveAs(file);
          shared.lastFile = { path: file, name };
          extra = `→ /runs/${ctx.runId}/${encodeURIComponent(name)}`;
          if (s.var) ctx.setVar(s.var, name);
          break;
        }
        default:
          throw new Error(`aksi "${s.action}" tidak dikenal`);
      }
      // nama langkah untuk log & screenshot: pakai label pengguna bila ada
      const stepName = s.label?.trim() || `${ACTIONS[s.action]} ${s.xpath || ''}`.trim();
      // nilai yang diketik tidak ditulis ke log (bisa berisi password)
      const detail = s.action === 'type' ? `(${s.value.length} karakter)` : s.action === 'open' || s.action === 'wait' || s.action === 'assertText' ? s.value : s.action === 'get' ? `[${GET_PROPS[s.prop || 'text']}${s.prop === 'attr' ? ' ' + s.attr : ''}] ${extra}` : extra;
      ctx.log('ok', s.label?.trim() ? `  ${i + 1}. ${s.label.trim()} — ${ACTIONS[s.action]} ${s.xpath || ''} ${detail}`.trimEnd() : `  ${i + 1}. ${ACTIONS[s.action]} ${s.xpath || ''} ${detail}`.trimEnd());
      // screenshot per langkah (pilihan di langkah), atau semua langkah kalau mode kartu "Setiap langkah"
      const want = s.shot || (mode === 'each' ? 'screen' : '');
      if (want) {
        const name = `${node.id}-langkah-${i + 1}.png`;
        const label = s.shotLabel?.trim() || `Langkah ${i + 1}: ${stepName}`.trim();
        const how = want === 'full' ? true : want === 'element' && loc ? loc : false;
        if (want === 'element' && !loc) ctx.log('warn', `     langkah ini tidak punya elemen, screenshot diambil dari layar`);
        await shot(name, label, how);
        if (s.shot) ctx.log('info', `     Screenshot: /runs/${ctx.runId}/${name}`);
      }
    }
    if (mode !== 'fail') {
      const file = `${node.id}.png`;
      await shot(file, 'Akhir skenario');
      ctx.log('info', `Screenshot: /runs/${ctx.runId}/${file}`);
    }
  } catch (e) {
    const file = `${node.id}-gagal.png`;
    const nm = (st) => st.label?.trim() || `${ACTIONS[st.action]} ${st.xpath || ''}`.trim();
    const where0 = i >= 0 && d.steps[i] ? `Langkah ${i + 1} gagal: ${nm(d.steps[i])}` : 'Gagal membuka halaman';
    await shot(file, where0);
    ctx.log('error', `Screenshot saat gagal: /runs/${ctx.runId}/${file}`);
    const where = i >= 0 && d.steps[i] ? `Langkah ${i + 1} (${nm(d.steps[i])})` : `Membuka ${d.url}`;
    throw new Error(`${where} gagal: ${String(e.message).split('\n')[0]}`);
  } finally {
    await page.close().catch(() => {});
  }
}
