// Keeps the tasks table in step with GitHub.
//
// Instead of storing every branch and PR ourselves, we ask GitHub for the
// current state of one issue and its links, run the status rules, and save the
// result. GitHub stays the source of truth.
//
// Tables used (planned schema for #5; adjust here if Dhruv's names differ):
//   repos(id, github_repo_id unique, full_name, installation_id, team_id)
//   tasks(repo_id, issue_number, title, assignee_login, assignee_avatar_url,
//         status, is_non_code, last_activity_at)   unique (repo_id, issue_number)
//   events(delivery_id unique, event, action, repo_full_name, payload, received_at)

import type { Octokit } from "octokit";
import { getGitHubApp } from "@/lib/github/app";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeStatus } from "@/lib/status/compute-status";
import { closedIssues, issueNumberFromBranch, mentionedIssues } from "@/lib/status/links";

type RepoRef = { id: number; full_name: string };

function split(fullName: string) {
  const [owner, repo] = fullName.split("/");
  return { owner, repo };
}

/** Save a connected repo and import all its issues as tasks (#9). */
export async function importRepo(installationId: number, repo: RepoRef) {
  const db = createAdminClient();
  const { data: row, error } = await db
    .from("repos")
    .upsert(
      { github_repo_id: repo.id, full_name: repo.full_name, installation_id: installationId },
      { onConflict: "github_repo_id" },
    )
    .select("id")
    .single();
  if (error) throw error;

  const octokit = await getGitHubApp().getInstallationOctokit(installationId);
  const issues = await octokit.paginate(octokit.rest.issues.listForRepo, {
    ...split(repo.full_name),
    state: "open",
    per_page: 100,
  });
  for (const issue of issues) {
    if (issue.pull_request) continue; // the issues list includes PRs; skip them
    await syncIssue(octokit, row.id, repo.full_name, issue.number);
  }
}

/** Re-read one issue from GitHub, work out its status and save the task. */
export async function syncIssue(
  octokit: Octokit,
  repoId: string,
  fullName: string,
  issueNumber: number,
) {
  const { owner, repo } = split(fullName);

  const { data: issue } = await octokit.rest.issues.get({ owner, repo, issue_number: issueNumber });
  if (issue.pull_request) return;

  const events = await octokit.paginate(octokit.rest.issues.listEvents, {
    owner, repo, issue_number: issueNumber, per_page: 100,
  });
  const lastReopen = events.filter((e) => e.event === "reopened").at(-1);

  // Branches named "<n>-something". Deleted branches simply aren't listed.
  const { data: refs } = await octokit.rest.git.listMatchingRefs({
    owner, repo, ref: `heads/${issueNumber}-`,
  });
  const branches = refs
    .map((r) => r.ref.replace("refs/heads/", ""))
    .filter((name) => issueNumberFromBranch(name) === issueNumber)
    .map((name) => ({ name, exists: true }));

  // PRs that come from such a branch or mention #n. A small team has few PRs,
  // so reading the latest 100 is simpler than GitHub search.
  const { data: prs } = await octokit.rest.pulls.list({
    owner, repo, state: "all", per_page: 100, sort: "updated", direction: "desc",
  });
  const linkedPrs = prs
    .filter((pr) => {
      const text = `${pr.title}\n${pr.body ?? ""}`;
      return (
        issueNumberFromBranch(pr.head.ref) === issueNumber ||
        mentionedIssues(text).includes(issueNumber)
      );
    })
    .map((pr) => ({
      state: pr.state as "open" | "closed",
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
      closesIssue: closedIssues(`${pr.title}\n${pr.body ?? ""}`).includes(issueNumber),
    }));

  const status = computeStatus(
    {
      state: issue.state as "open" | "closed",
      reopenedAt: lastReopen ? new Date(lastReopen.created_at) : null,
    },
    branches,
    linkedPrs,
  );

  const db = createAdminClient();
  const { error } = await db.from("tasks").upsert(
    {
      repo_id: repoId,
      issue_number: issueNumber,
      title: issue.title,
      assignee_login: issue.assignee?.login ?? null,
      assignee_avatar_url: issue.assignee?.avatar_url ?? null,
      status,
      is_non_code: issue.labels.some((l) => (typeof l === "string" ? l : l.name) === "non-code"),
      last_activity_at: new Date().toISOString(),
    },
    { onConflict: "repo_id,issue_number" },
  );
  if (error) throw error;
}

/** Look up our repo row for a webhook and re-sync the given issues. */
export async function syncIssues(installationId: number, repo: RepoRef, numbers: number[]) {
  const db = createAdminClient();
  const fullName = repo.full_name;
  const { data: row } = await db.from("repos").select("id").eq("github_repo_id", repo.id).maybeSingle();
  if (!row) {
    // First event from a repo we haven't seen, e.g. the app was installed
    // before this code was deployed. Import everything once instead.
    await importRepo(installationId, repo);
    return;
  }
  if (numbers.length === 0) return;
  const octokit = await getGitHubApp().getInstallationOctokit(installationId);
  for (const n of numbers) {
    try {
      await syncIssue(octokit, row.id, fullName, n);
    } catch (err) {
      // e.g. "#99" in a PR body where issue 99 doesn't exist
      console.error(`Could not sync ${fullName}#${n}`, err);
    }
  }
}
