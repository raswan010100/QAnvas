// Tes koneksi ke GitLab / GitHub dengan pengaturan yang tersimpan (atau yang sedang diisi, sebelum disimpan).
import { body, fail, handle, json } from "@/server/http";
import { readSettings, repoClient, resolveToken } from "@/server/repo/sync";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const scope = new URL(req.url).searchParams.get("project") ?? "";
  const saved = await readSettings(scope);
  const input = await body<Record<string, string>>(req);
  const cfg = { ...saved, ...Object.fromEntries(Object.entries(input).filter(([k, v]) => typeof v === "string" && v && k !== "reuseTokenFrom")) };
  if (cfg.provider === "github" && !cfg.url) cfg.url = "https://github.com";
  // token: yang tersimpan (MASK/kosong), pinjaman dari project lain, atau yang baru diketik
  cfg.token = input.reuseTokenFrom || (input.token && input.token !== "********") ? await resolveToken(scope, input, saved, cfg.provider, cfg.url) : saved.token;
  if (!cfg.url || !cfg.project || !cfg.token) return fail("Isi alamat, repo/project, dan token dulu");
  try {
    const gl = repoClient(cfg);
    const [me, project] = await Promise.all([gl.me(), gl.project()]);
    const branch = cfg.branch || "main";
    const files = await gl.tree(branch, cfg.folder || "workflows");
    // repo kosong (belum ada commit): disiapkan otomatis saat pengajuan pertama; branch tidak ada di repo berisi: salah ketik
    const hasBranch = !!(await gl.branch(branch));
    const empty = hasBranch ? false : await gl.isEmpty();
    return json({
      empty,
      missingBranch: !hasBranch && !empty ? branch : null,
      user: me.name || me.username,
      project: project.path_with_namespace,
      url: project.web_url,
      defaultBranch: project.default_branch,
      scenarios: files.filter((f: { path: string }) => f.path.endsWith(".qanvas.json")).length,
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), 502);
  }
});
