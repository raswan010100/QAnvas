// Klien kecil untuk TestRail API v2 (TestRail Cloud *.testrail.io maupun TestRail Server di jaringan kantor).
// Login memakai email + API key (Basic auth). Hanya endpoint yang dipakai QAnvas: baca project/suite/case/status,
// buat Test Run, kirim hasil per case, dan lampirkan file ke hasil.
//
// Sertifikat kantor (CA internal): jalankan QAnvas dengan NODE_OPTIONS=--use-system-ca atau NODE_EXTRA_CA_CERTS.
import fs from 'node:fs/promises';
import path from 'node:path';

export class TestRailError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Pesan yang bisa dipahami untuk galat umum dari TestRail. */
function explain(status, body, what) {
  const detail = typeof body?.error === 'string' ? body.error : '';
  if (status === 401) return 'Email atau API key TestRail ditolak (401). Periksa keduanya, dan pastikan API aktif di Administration → Site Settings → API.';
  if (status === 403) return `Akses ditolak TestRail (403) saat ${what}. Pastikan akun ini punya akses ke project tersebut.${detail ? ` (${detail})` : ''}`;
  if (status === 429) return 'TestRail menolak karena terlalu banyak permintaan (429). Coba lagi sebentar lagi.';
  if (status === 404) return `Tidak ditemukan di TestRail (404) saat ${what}. Periksa alamat TestRail.`;
  return `TestRail menjawab ${status} saat ${what}${detail ? `: ${detail}` : ''}`;
}

/**
 * cfg: { url: "https://perusahaan.testrail.io", user: "email@kantor", apiKey }
 */
export function testrail(cfg, fetchImpl = fetch) {
  const base = `${String(cfg.url || '').replace(/\/+$/, '')}/index.php?/api/v2/`;
  const auth = `Basic ${Buffer.from(`${cfg.user}:${cfg.apiKey}`).toString('base64')}`;

  async function call(method, endpoint, { body, form, what = endpoint } = {}) {
    let res;
    try {
      res = await fetchImpl(base + endpoint, {
        method,
        headers: { Authorization: auth, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: form || (body ? JSON.stringify(body) : undefined),
        signal: AbortSignal.timeout(30000),
      });
    } catch (e) {
      const cause = e?.cause?.code || e?.cause?.message || e?.message || String(e);
      if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(cause)) {
        throw new TestRailError(`Sertifikat HTTPS TestRail tidak dikenali (${cause}). Jalankan QAnvas dengan NODE_OPTIONS=--use-system-ca.`, 0);
      }
      throw new TestRailError(`TestRail tidak bisa dihubungi (${cause}). Periksa alamat TestRail, jaringan kantor / VPN.`, 0);
    }
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) throw new TestRailError(explain(res.status, data, what), res.status);
    // alamat yang bukan TestRail biasanya menjawab halaman HTML
    if (typeof data === 'string' && /<html/i.test(data)) throw new TestRailError('Alamat ini tidak menjawab seperti TestRail. Periksa alamat TestRail (contoh: https://perusahaan.testrail.io).', 0);
    return data;
  }

  /** Endpoint daftar: TestRail baru membalas { <key>: [...], _links: { next } }, versi lama membalas array. */
  async function all(endpoint, key, what) {
    const out = [];
    let next = endpoint;
    for (let i = 0; next && i < 40; i++) {
      const d = await call('GET', next, { what });
      if (Array.isArray(d)) return out.concat(d);
      out.push(...(d?.[key] || []));
      const link = d?._links?.next;
      // _links.next berbentuk "/api/v2/get_tests/1&limit=250&offset=250"
      next = link ? String(link).replace(/^.*?api\/v2\//, '') : null;
    }
    return out;
  }

  return {
    /** Akun pemilik API key. */
    async me() {
      try {
        return await call('GET', 'get_current_user', { what: 'membaca akun' });
      } catch (e) {
        // get_current_user baru ada di TestRail 6.6+
        if (e.status === 400 || e.status === 404) return call('GET', `get_user_by_email&email=${encodeURIComponent(cfg.user)}`, { what: 'membaca akun' });
        throw e;
      }
    },
    projects: () => all('get_projects', 'projects', 'membaca daftar project'),
    project: (id) => call('GET', `get_project/${id}`, { what: `membuka project P${id}` }),
    suites: (projectId) => call('GET', `get_suites/${projectId}`, { what: 'membaca daftar suite' }),
    getCase: (id) => call('GET', `get_case/${id}`, { what: `membaca case C${id}` }),
    statuses: () => call('GET', 'get_statuses', { what: 'membaca daftar status' }),
    getRun: (id) => call('GET', `get_run/${id}`, { what: `membuka Test Run R${id}` }),
    tests: (runId) => all(`get_tests/${runId}`, 'tests', `membaca isi Test Run R${runId}`),
    addRun: (projectId, body) => call('POST', `add_run/${projectId}`, { body, what: 'membuat Test Run' }),
    updateRun: (runId, body) => call('POST', `update_run/${runId}`, { body, what: `memperbarui Test Run R${runId}` }),
    addResultsForCases: (runId, results) => call('POST', `add_results_for_cases/${runId}`, { body: { results }, what: 'mengirim hasil' }),
    /** Lampirkan file ke sebuah hasil (TestRail 5.7+). */
    async attachToResult(resultId, file) {
      const form = new FormData();
      form.append('attachment', new Blob([await fs.readFile(file)]), path.basename(file));
      return call('POST', `add_attachment_to_result/${resultId}`, { form, what: `melampirkan ${path.basename(file)}` });
    },
  };
}
