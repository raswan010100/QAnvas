// Istilah per penyedia repo: GitLab memakai Merge Request (!12), GitHub memakai Pull Request (#12).
export type RepoProvider = "gitlab" | "github";

export interface RepoTerms {
  name: string;
  /** sebutan pengajuan perubahan */
  mr: string;
  /** singkatan, untuk tombol sempit */
  short: string;
  /** penanda nomor pengajuan, misal !12 atau #12 */
  ref: (n: number | string) => string;
}

export function repoTerms(provider?: string | null): RepoTerms {
  return provider === "github"
    ? { name: "GitHub", mr: "Pull Request", short: "PR", ref: (n) => `#${n}` }
    : { name: "GitLab", mr: "Merge Request", short: "MR", ref: (n) => `!${n}` };
}
