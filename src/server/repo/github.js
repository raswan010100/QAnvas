// Klien kecil untuk GitHub REST API (github.com atau GitHub Enterprise Server).
// Antarmukanya sama dengan gitlab.js, dan bentuk datanya ikut GitLab (iid, web_url, source_branch, state opened|merged|closed),
// jadi sync.js tidak perlu tahu sedang bicara dengan yang mana. Pull Request = Merge Request.
//
// Token: fine-grained (Contents: Read and write, Pull requests: Read and write) atau classic dengan scope "repo".
// Sertifikat kantor (GitHub Enterprise dengan CA internal): jalankan QAnvas dengan NODE_EXTRA_CA_CERTS=/path/ca.pem.

const enc = encodeURIComponent;
const encPath = (p) => String(p).split('/').map(enc).join('/');

export class GitHubError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function explain(status, body, what, headers) {
  const detail = body?.message ? String(body.message) + (body.errors?.length ? ` (${body.errors.map((e) => e.message || e.code).join(', ')})` : '') : '';
  if (status === 401) return 'Token GitHub ditolak (401). Periksa token di pengaturan Repository.';
  if (status === 403 && headers?.get('x-ratelimit-remaining') === '0') return 'Batas pemakaian API GitHub habis untuk sementara. Coba lagi beberapa menit lagi.';
  if (status === 403) {
    // token fine-grained: GitHub memberi tahu izin apa yang dibutuhkan, misal "contents=write"
    const need = headers?.get('x-accepted-github-permissions');
    const fine = /not accessible by personal access token/i.test(detail);
    return (
      `Akses ditolak GitHub (403) saat ${what}.` +
      (fine
        ? ' Token fine-grained Anda belum boleh menulis ke repo ini. Di GitHub: Settings → Developer settings → Fine-grained tokens → Edit token: masukkan repo ini di Repository access, lalu atur Contents dan Pull requests ke “Read and write”.'
        : ' Token perlu izin Contents dan Pull requests (Read and write) untuk repo ini.') +
      (need ? ` Izin yang diminta GitHub: ${need.replace(/;/g, ' atau ')}.` : '') +
      (detail && !fine ? ` (${detail})` : '')
    );
  }
  if (status === 404) return `Tidak ditemukan di GitHub (404) saat ${what}. Periksa owner/repo, atau pastikan token diberi akses ke repo ini.`;
  return `GitHub menjawab ${status} saat ${what}${detail ? `: ${detail}` : ''}`;
}

/** Alamat API dari alamat web: github.com → api.github.com, GitHub Enterprise → <alamat>/api/v3. */
export function githubApiBase(url) {
  const u = String(url || 'https://github.com').replace(/\/+$/, '');
  if (/^https?:\/\/(www\.)?github\.com$/i.test(u)) return 'https://api.github.com';
  if (/\/api\/v3$/i.test(u) || /^https?:\/\/api\./i.test(u)) return u;
  return `${u}/api/v3`;
}

/** Pull Request GitHub → bentuk Merge Request ala GitLab. */
function asMergeRequest(pr) {
  if (!pr) return null;
  return {
    iid: pr.number,
    title: pr.title,
    description: pr.body || '',
    source_branch: pr.head?.ref,
    target_branch: pr.base?.ref,
    state: pr.merged_at ? 'merged' : pr.state === 'open' ? 'opened' : 'closed',
    web_url: pr.html_url,
    author: pr.user ? { name: pr.user.login, username: pr.user.login } : null,
    merged_by: pr.merged_by ? { name: pr.merged_by.login } : null,
    merged_at: pr.merged_at || null,
    merge_commit_sha: pr.merge_commit_sha || null,
    created_at: pr.created_at,
    updated_at: pr.updated_at,
    draft: !!pr.draft,
  };
}

/**
 * cfg: { url: "https://github.com" | "https://github.kantor.co.id", project: "owner/repo", token }
 */
export function github(cfg, fetchImpl = fetch) {
  const base = githubApiBase(cfg.url);
  const [owner, name] = String(cfg.project || '').split('/');
  const repo = `/repos/${enc(owner || '')}/${enc(name || '')}`;

  async function call(method, path, { body, what = path, raw = false, allow404 = false, allow409 = false } = {}) {
    let res;
    try {
      res = await fetchImpl(path.startsWith('http') ? path : base + path, {
        method,
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'QAnvas',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      const cause = e?.cause?.code || e?.cause?.message || e?.message || String(e);
      if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(cause)) {
        throw new GitHubError(`Sertifikat HTTPS GitHub tidak dikenali (${cause}). Jalankan QAnvas dengan NODE_EXTRA_CA_CERTS=/path/sertifikat-kantor.pem.`, 0);
      }
      throw new GitHubError(`GitHub tidak bisa dihubungi (${cause}). Periksa alamat GitHub, jaringan kantor / VPN.`, 0);
    }
    if (allow404 && res.status === 404) return null;
    // 409 "Git Repository is empty": repo belum punya commit
    if (allow409 && res.status === 409) return null;
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) throw new GitHubError(explain(res.status, data, what, res.headers), res.status);
    return raw ? { data, headers: res.headers } : data;
  }

  /** Semua halaman (maks. 20 × 100), mengikuti header Link rel="next". */
  async function all(path, what) {
    const out = [];
    let next = `${path}${path.includes('?') ? '&' : '?'}per_page=100`;
    for (let page = 0; next && page < 20; page++) {
      const r = await call('GET', next, { what, raw: true, allow404: true, allow409: true });
      if (!r) break;
      out.push(...(Array.isArray(r.data) ? r.data : []));
      next = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || '')?.[1] || null;
    }
    return out;
  }

  const names = new Map();
  /** Nama tampilan akun (kalau diisi di profil GitHub), selain itu login. */
  async function displayName(login) {
    if (!login) return '';
    if (!names.has(login)) names.set(login, call('GET', `/users/${enc(login)}`, { what: 'membaca akun', allow404: true }).then((u) => u?.name || login).catch(() => login));
    return names.get(login);
  }

  async function contentSha(ref, path) {
    const f = await call('GET', `${repo}/contents/${encPath(path)}?ref=${enc(ref)}`, { what: `membaca ${path}`, allow404: true });
    return f && !Array.isArray(f) ? f.sha : null;
  }

  return {
    async me() {
      const u = await call('GET', '/user', { what: 'membaca akun' });
      return { username: u.login, name: u.name || u.login };
    },
    async project() {
      const r = await call('GET', repo, { what: 'membuka repo' });
      return { path_with_namespace: r.full_name, default_branch: r.default_branch, web_url: r.html_url };
    },
    async branch(name) {
      return call('GET', `${repo}/branches/${encPath(name)}`, { what: `membaca branch ${name}`, allow404: true, allow409: true });
    },
    async isEmpty() {
      const r = await call('GET', `${repo}/commits?per_page=1`, { what: 'membaca riwayat repo', allow404: true, allow409: true, raw: true });
      return !r || !Array.isArray(r.data) || r.data.length === 0;
    },
    /** Commit pertama di repo kosong (README). GitHub memakai branch bawaan repo, jadi namanya dicek sesudahnya. */
    async initRepo(branch, readme) {
      await call('PUT', `${repo}/contents/README.md`, {
        what: `menyiapkan branch ${branch}`,
        body: { message: 'Siapkan repo skenario QAnvas', content: Buffer.from(readme, 'utf8').toString('base64') },
      });
      const made = await call('GET', repo, { what: 'membuka repo' });
      if (made.default_branch !== branch) {
        const head = await call('GET', `${repo}/git/ref/heads/${encPath(made.default_branch)}`, { what: `membaca branch ${made.default_branch}` });
        await call('POST', `${repo}/git/refs`, { what: `membuat branch ${branch}`, body: { ref: `refs/heads/${branch}`, sha: head.object.sha } });
      }
    },
    /** Semua file di folder skenario, termasuk subfolder (folder di Explorer QAnvas). */
    async tree(ref, folder) {
      const t = await call('GET', `${repo}/git/trees/${encPath(ref)}?recursive=1`, { what: 'membaca daftar skenario', allow404: true, allow409: true });
      if (!t || !Array.isArray(t.tree)) return [];
      const prefix = `${String(folder).replace(/\/+$/, '')}/`;
      return t.tree
        .filter((i) => i.type === 'blob' && i.path.startsWith(prefix))
        .map((i) => ({ path: i.path, name: i.path.split('/').pop(), id: i.sha, type: 'blob' }));
    },
    async file(ref, path) {
      const f = await call('GET', `${repo}/contents/${encPath(path)}?ref=${enc(ref)}`, { what: `membaca ${path}`, allow404: true, allow409: true });
      if (!f || Array.isArray(f)) return null;
      let content = f.content;
      // file > 1 MB: isi tidak ikut, ambil lewat blob
      if (f.encoding !== 'base64' || !content) content = (await call('GET', `${repo}/git/blobs/${f.sha}`, { what: `membaca ${path}` }))?.content || '';
      return { content: Buffer.from(content, 'base64').toString('utf8'), blob: f.sha, commit: null };
    },
    async history(ref, path) {
      const list = await all(`${repo}/commits?sha=${enc(ref)}&path=${enc(path)}`, `membaca riwayat ${path}`);
      return list.map((c) => ({
        id: c.sha,
        short_id: c.sha.slice(0, 8),
        committed_date: c.commit?.committer?.date || c.commit?.author?.date,
        author_name: c.commit?.author?.name || c.author?.login,
        message: c.commit?.message,
      }));
    },
    async mergeRequestsOfCommit(sha) {
      const prs = await call('GET', `${repo}/commits/${enc(sha)}/pulls`, { what: 'membaca Pull Request commit', allow404: true });
      const out = [];
      for (const pr of prs || []) {
        const m = asMergeRequest(pr);
        // daftar ini tidak memuat siapa yang menggabungkan: ambil detailnya
        if (m.state === 'merged') {
          const full = await call('GET', `${repo}/pulls/${pr.number}`, { what: `membaca Pull Request #${pr.number}`, allow404: true });
          if (full?.merged_by) m.merged_by = { name: await displayName(full.merged_by.login) };
        }
        out.push(m);
      }
      return out;
    },
    /** previousPath = file dipindah ke folder lain: tulis di tempat baru, lalu hapus yang lama. */
    async commit({ branch, startBranch, message, path, content, create, previousPath }) {
      if (startBranch) {
        const from = await call('GET', `${repo}/git/ref/heads/${encPath(startBranch)}`, { what: `membaca branch ${startBranch}` });
        await call('POST', `${repo}/git/refs`, { what: 'membuat branch', body: { ref: `refs/heads/${branch}`, sha: from.object.sha } });
      }
      const sha = await contentSha(branch, path);
      if ((create || previousPath) && sha) throw new GitHubError(`File ${path} sudah ada di branch ${branch}`, 409);
      const r = await call('PUT', `${repo}/contents/${encPath(path)}`, {
        what: 'menyimpan perubahan ke branch',
        body: { message, content: Buffer.from(content, 'utf8').toString('base64'), branch, ...(sha ? { sha } : {}) },
      });
      if (previousPath) {
        const old = await contentSha(branch, previousPath);
        if (old) {
          await call('DELETE', `${repo}/contents/${encPath(previousPath)}`, {
            what: `memindahkan ${previousPath}`,
            body: { message: `${message} (pindah dari ${previousPath})`, sha: old, branch },
          });
        }
      }
      return { id: r.commit?.sha };
    },
    async openMergeRequest({ source, target, title, description }) {
      const pr = await call('POST', `${repo}/pulls`, { what: 'membuat Pull Request', body: { title, head: source, base: target, body: description } });
      return asMergeRequest(pr);
    },
    async updateMergeRequest(iid, patch) {
      const body = {};
      if (patch.description !== undefined) body.body = patch.description;
      if (patch.title !== undefined) body.title = patch.title;
      return asMergeRequest(await call('PATCH', `${repo}/pulls/${iid}`, { what: 'memperbarui Pull Request', body }));
    },
    async openMergeRequests(target) {
      const prs = await all(`${repo}/pulls?state=open&base=${enc(target)}&sort=updated&direction=desc`, 'membaca daftar Pull Request');
      return Promise.all(
        prs.map(async (pr) => {
          const m = asMergeRequest(pr);
          if (m.author) m.author.name = await displayName(m.author.username);
          return m;
        }),
      );
    },
    async mergeRequestFiles(iid) {
      const files = await all(`${repo}/pulls/${iid}/files`, `membaca perubahan #${iid}`);
      return files.map((f) => ({
        old_path: f.previous_filename || f.filename,
        new_path: f.filename,
        new_file: f.status === 'added',
        deleted_file: f.status === 'removed',
        renamed_file: f.status === 'renamed',
      }));
    },
    async mergeRequest(iid) {
      const m = asMergeRequest(await call('GET', `${repo}/pulls/${iid}`, { what: `membaca Pull Request #${iid}`, allow404: true }));
      if (m?.author) m.author.name = await displayName(m.author.username);
      if (m?.merged_by) m.merged_by.name = await displayName(m.merged_by.name);
      return m;
    },
    /** Yang menyetujui: review terakhir tiap orang berstatus APPROVED. */
    async approvers(iid) {
      const reviews = await all(`${repo}/pulls/${iid}/reviews`, 'membaca persetujuan').catch(() => []);
      const last = new Map();
      for (const r of reviews) if (r.user?.login && r.state !== 'COMMENTED') last.set(r.user.login, r.state);
      const ok = [...last].filter(([, st]) => st === 'APPROVED').map(([login]) => login);
      return Promise.all(ok.map(displayName));
    },
  };
}
