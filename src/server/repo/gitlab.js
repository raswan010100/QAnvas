// Klien kecil untuk GitLab REST API v4 (self-hosted atau gitlab.com).
// Hanya endpoint yang dipakai panel Repository: baca file, buat commit di branch baru, buka Merge Request,
// dan baca siapa yang menyetujui / menggabungkan. Token dikirim lewat header PRIVATE-TOKEN.
//
// Sertifikat kantor (CA internal): jalankan QAnvas dengan NODE_EXTRA_CA_CERTS=/path/ca.pem.

const enc = encodeURIComponent;

export class GitLabError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Pesan yang bisa dipahami untuk error umum dari GitLab. */
function explain(status, body, what) {
  const detail = typeof body?.message === 'string' ? body.message : body?.message ? JSON.stringify(body.message) : body?.error || '';
  if (status === 401) return 'Token GitLab ditolak (401). Periksa token di pengaturan Repository; token perlu scope "api".';
  if (status === 403) return `Akses ditolak GitLab (403) saat ${what}. Pastikan akun Anda minimal Developer di project ini.${detail ? ` (${detail})` : ''}`;
  if (status === 404) return `Tidak ditemukan di GitLab (404) saat ${what}. Periksa alamat GitLab dan path project.`;
  return `GitLab menjawab ${status} saat ${what}${detail ? `: ${detail}` : ''}`;
}

/**
 * Buat klien untuk satu project.
 * cfg: { url: "https://gitlab.kantor.co.id", project: "qa/qanvas-skenario", token }
 */
export function gitlab(cfg, fetchImpl = fetch) {
  const base = `${String(cfg.url || '').replace(/\/+$/, '')}/api/v4`;
  const project = `/projects/${enc(cfg.project)}`;

  async function call(method, path, { body, what = path, raw = false, allow404 = false } = {}) {
    let res;
    try {
      res = await fetchImpl(base + path, {
        method,
        headers: { 'PRIVATE-TOKEN': cfg.token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      const cause = e?.cause?.code || e?.cause?.message || e?.message || String(e);
      if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(cause)) {
        throw new GitLabError(`Sertifikat HTTPS GitLab tidak dikenali (${cause}). Jalankan QAnvas dengan NODE_EXTRA_CA_CERTS=/path/sertifikat-kantor.pem.`, 0);
      }
      throw new GitLabError(`GitLab tidak bisa dihubungi (${cause}). Periksa alamat GitLab, jaringan kantor / VPN.`, 0);
    }
    if (allow404 && res.status === 404) return null;
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) throw new GitLabError(explain(res.status, data, what), res.status);
    return raw ? { data, headers: res.headers } : data;
  }

  /** Semua halaman dari endpoint daftar (maks. 20 halaman × 100). */
  async function all(path, what) {
    const out = [];
    for (let page = 1; page <= 20; page++) {
      const sep = path.includes('?') ? '&' : '?';
      const r = await call('GET', `${path}${sep}per_page=100&page=${page}`, { what, raw: true, allow404: true });
      if (!r) break;
      out.push(...r.data);
      const next = r.headers.get('x-next-page');
      if (!next || r.data.length < 100) break;
    }
    return out;
  }

  return {
    /** Akun pemilik token: { username, name } */
    me: () => call('GET', '/user', { what: 'membaca akun' }),
    /** Info project: { path_with_namespace, default_branch, web_url } */
    project: () => call('GET', project, { what: 'membuka project' }),
    /** Branch ada? (null kalau belum ada) */
    branch: (name) => call('GET', `${project}/repository/branches/${enc(name)}`, { what: `membaca branch ${name}`, allow404: true }),
    /** Repo belum punya commit sama sekali. */
    async isEmpty() {
      return !!(await call('GET', project, { what: 'membuka project' }))?.empty_repo;
    },
    /** Commit pertama di repo kosong: membuat branch resmi berisi README. */
    initRepo: (branch, readme) =>
      call('POST', `${project}/repository/commits`, {
        what: `menyiapkan branch ${branch}`,
        body: { branch, commit_message: 'Siapkan repo skenario QAnvas', actions: [{ action: 'create', file_path: 'README.md', content: readme }] },
      }),
    /** Daftar file di folder pada branch: [{ path, name, id (blob) }] (kosong kalau folder belum ada). */
    /** Semua file di folder skenario, termasuk subfolder (folder di Explorer QAnvas). */
    async tree(ref, folder) {
      const items = await all(`${project}/repository/tree?ref=${enc(ref)}&path=${enc(folder)}&recursive=true`, 'membaca daftar skenario');
      return items.filter((i) => i.type === 'blob');
    },
    /** Isi file: { content (teks), blob, commit } atau null kalau tidak ada. */
    async file(ref, path) {
      const f = await call('GET', `${project}/repository/files/${enc(path)}?ref=${enc(ref)}`, { what: `membaca ${path}`, allow404: true });
      if (!f) return null;
      return { content: Buffer.from(f.content || '', f.encoding === 'base64' ? 'base64' : 'utf8').toString('utf8'), blob: f.blob_id, commit: f.last_commit_id };
    },
    /** Riwayat commit yang mengubah file di branch (terbaru dulu). */
    history: (ref, path) => all(`${project}/repository/commits?ref_name=${enc(ref)}&path=${enc(path)}`, `membaca riwayat ${path}`),
    /** Merge Request yang memuat commit ini. */
    mergeRequestsOfCommit: (sha) => call('GET', `${project}/repository/commits/${enc(sha)}/merge_requests`, { what: 'membaca Merge Request commit', allow404: true }),
    /**
     * Commit satu file ke branch; startBranch = buat branch baru dari branch itu.
     * previousPath = file dipindah ke folder lain (dalam commit yang sama).
     */
    commit({ branch, startBranch, message, path, content, create, previousPath }) {
      const action = previousPath ? { action: 'move', previous_path: previousPath, file_path: path, content } : { action: create ? 'create' : 'update', file_path: path, content };
      return call('POST', `${project}/repository/commits`, {
        what: 'menyimpan perubahan ke branch',
        body: { branch, ...(startBranch ? { start_branch: startBranch } : {}), commit_message: message, actions: [action] },
      });
    },
    /** Buka Merge Request. */
    openMergeRequest({ source, target, title, description }) {
      return call('POST', `${project}/merge_requests`, {
        what: 'membuat Merge Request',
        body: { source_branch: source, target_branch: target, title, description, remove_source_branch: true },
      });
    },
    /** Ubah judul / deskripsi Merge Request. */
    updateMergeRequest: (iid, patch) => call('PUT', `${project}/merge_requests/${iid}`, { what: 'memperbarui Merge Request', body: patch }),
    /** Status Merge Request: { state: opened|merged|closed|locked, web_url, merged_by, merged_at } */
    /** Merge Request terbuka ke branch target, terbaru dulu. */
    openMergeRequests: (target) =>
      all(`${project}/merge_requests?state=opened&target_branch=${enc(target)}&order_by=updated_at&sort=desc`, 'membaca daftar Merge Request'),

    /** File yang berubah di sebuah Merge Request: [{ old_path, new_path, new_file, deleted_file, renamed_file }]. */
    async mergeRequestFiles(iid) {
      // /diffs ada sejak GitLab 15.7; GitLab lama memakai /changes
      const d = await call('GET', `${project}/merge_requests/${iid}/diffs?per_page=100`, { what: `membaca perubahan !${iid}`, allow404: true });
      if (Array.isArray(d)) return d;
      const c = await call('GET', `${project}/merge_requests/${iid}/changes`, { what: `membaca perubahan !${iid}` });
      return c?.changes || [];
    },

    mergeRequest: (iid) => call('GET', `${project}/merge_requests/${iid}`, { what: `membaca Merge Request !${iid}`, allow404: true }),
    /** Siapa yang menyetujui: [nama] (kosong kalau fitur approval tidak dipakai). */
    async approvers(iid) {
      const a = await call('GET', `${project}/merge_requests/${iid}/approvals`, { what: 'membaca persetujuan', allow404: true }).catch(() => null);
      return (a?.approved_by || []).map((x) => x.user?.name || x.user?.username).filter(Boolean);
    },
  };
}
