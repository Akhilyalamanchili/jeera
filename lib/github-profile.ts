import {
  githubPublicCommits,
  githubUserProfile,
  type GitHubCommit,
  type GitHubUserProfile,
} from "./github";
import { service } from "./supabase";

export type GitHubProfileSnapshot = {
  profile: GitHubUserProfile | null;
  commits: GitHubCommit[];
};

export async function loadGitHubProfile(
  username: string,
): Promise<GitHubProfileSnapshot> {
  const [profile, publicCommits] = await Promise.all([
    githubUserProfile(username),
    githubPublicCommits(username),
  ]);
  const linked: GitHubCommit[] = [];
  try {
    const admin = service();
    const [activity, repositories] = await Promise.all([
      admin
        .from("github_activity")
        .select("external_id,title,url,occurred_at,repository_id")
        .eq("kind", "commit")
        .ilike("actor_login", username)
        .order("occurred_at", { ascending: false })
        .limit(100),
      admin.from("github_repositories").select("id,full_name"),
    ]);
    const repoNames = new Map<number, string>(
      (repositories.data ?? []).map((row) => [
        row.id as number,
        row.full_name as string,
      ]),
    );
    for (const row of activity.data ?? []) {
      linked.push({
        id: String(row.external_id ?? row.url),
        title: String(row.title ?? "Commit"),
        url: String(row.url ?? "https://github.com"),
        date: String(row.occurred_at ?? ""),
        repo: repoNames.get(row.repository_id as number) ?? "Linked repository",
      });
    }
  } catch {
    /* Linked repository activity is optional. */
  }
  const seen = new Set<string>();
  const commits = [...publicCommits, ...linked]
    .filter((commit) => {
      if (!commit.date) return false;
      const key = commit.id || commit.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return { profile, commits };
}
