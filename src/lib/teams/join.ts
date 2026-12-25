// Join a team automatically at sign-in (#30).
//
// A team owns repos. Anyone GitHub lets push to one of those repos is on the
// project, so we add them to that team. No invites to send or accept.

import { getGitHubApp } from "@/lib/github/app";
import { createAdminClient } from "@/lib/supabase/admin";
import { roleFromPermission } from "./roles";

/**
 * Adds the signed-in user to every team with a connected repo they can push to.
 * Already a member? Nothing changes (their role stays as it is).
 * Uses the service-role client because the user can't write team_members.
 */
export async function joinTeams(userId: string, githubLogin: string) {
  const db = createAdminClient();
  const { data: repos, error } = await db
    .from("repos")
    .select("team_id, full_name, installation_id")
    .order("id");
  if (error) throw error;

  const app = getGitHubApp();
  const joined = new Set<number>();
  for (const repo of repos ?? []) {
    if (joined.has(repo.team_id) || !repo.installation_id) continue; // one repo per team is enough
    const [owner, name] = repo.full_name.split("/");
    try {
      const octokit = await app.getInstallationOctokit(repo.installation_id);
      const { data } = await octokit.rest.repos.getCollaboratorPermissionLevel({
        owner,
        repo: name,
        username: githubLogin,
      });
      // role_name is the exact role (maintain, triage...); permission is the older, coarser field.
      const role = roleFromPermission(data.role_name ?? data.permission);
      if (!role) continue;

      const { error: insertError } = await db
        .from("team_members")
        .upsert(
          { team_id: repo.team_id, user_id: userId, github_login: githubLogin, role },
          { onConflict: "team_id,user_id", ignoreDuplicates: true },
        );
      if (insertError) throw insertError;
      joined.add(repo.team_id);
    } catch (err) {
      // GitHub answers 404 when the user isn't a collaborator at all. One repo
      // failing shouldn't stop the others.
      console.error(`Could not check ${githubLogin} on ${repo.full_name}`, err);
    }
  }
  return [...joined];
}
