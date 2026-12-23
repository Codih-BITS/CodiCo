// Keeps the tasks table in step with GitHub.
//
// Instead of storing every branch and PR ourselves, we ask GitHub for the
// current state of one issue and its links, run the status rules, and save the
// result. GitHub stays the source of truth.
//
// Tables (supabase/migrations, #5): teams, repos, tasks. The webhook route
// also writes events. Every repo belongs to a team, and every task to a repo.

import type { Octokit } from "octokit";
import { getGitHubApp } from "@/lib/github/app";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeStatus } from "@/lib/status/compute-status";
import { closedIssues, issueNumberFromBranch, linkedIssues } from "@/lib/status/links";
import { assignmentDates, latestDate } from "./task-dates";

type RepoRef = { id: number; full_name: string };

function split(fullName: string) {
  const [owner, repo] = fullName.split("/");
  return { owner, repo };
}

/** Save a connected repo and import all its open issues as tasks (#9). */
export async function importRepo(installationId: number, repo: RepoRef) {
  // Talk to GitHub first. If that fails we save nothing, so the next event
  // from this repo tries the whole import again.
  const octokit = await getGitHubApp().getInstallationOctokit(installationId);
  const issues = await octokit.paginate(octokit.rest.issues.listForRepo, {
    ...split(repo.full_name),
    state: "open",
    per_page: 100,
  });

  const db = createAdminClient();
  const { data: existing, error: findError } = await db
    .from("repos")
    .select("id")
    .eq("github_repo_id", repo.id)
    .maybeSingle();
  if (findError) throw findError;

  let repoId: number;
  if (existing) {
    // Already connected: keep its team, refresh the name in case it was renamed.
    const { error } = await db
      .from("repos")
      .update({ full_name: repo.full_name, installation_id: installationId })
      .eq("id", existing.id);
    if (error) throw error;
    repoId = existing.id;
  } else {
    const teamId = await teamForInstallation(installationId);
    const { data: row, error } = await db
      .from("repos")
      .insert({
        team_id: teamId,
        github_repo_id: repo.id,
        full_name: repo.full_name,
        installation_id: installationId,
      })
      .select("id")
      .single();
    if (error) throw error;
    repoId = row.id;
  }

  // The issues list includes PRs; skip them.
  const numbers = issues.filter((issue) => !issue.pull_request).map((issue) => issue.number);
  await syncAll(octokit, repoId, repo.full_name, numbers, null, null);
}

/**
 * The team a new repo joins: one team per GitHub account or org that installed
 * the app, named after it (e.g. "Codih-BITS"). Created the first time.
 * TODO: let a team owner pick or rename the team once there is a team page.
 */
async function teamForInstallation(installationId: number): Promise<number> {
  const { data: installation } = await getGitHubApp().octokit.rest.apps.getInstallation({
    installation_id: installationId,
  });
  const account = installation.account;
  const name = account && "login" in account ? account.login : account?.slug ?? `installation-${installationId}`;

  const db = createAdminClient();
  const { data: team, error } = await db
    .from("teams")
    .select("id")
    .eq("name", name)
    .order("id")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (team) return team.id;

  const { data: created, error: insertError } = await db
    .from("teams")
    .insert({ name })
    .select("id")
    .single();
  if (insertError) throw insertError;
  return created.id;
}

/**
 * Look up our repo row for a webhook and re-sync the given issues.
 * `deletedBranch` is set when the event is a branch being deleted.
 */
export async function syncIssues(
  installationId: number,
  repo: RepoRef,
  numbers: number[],
  activityAt: Date | null,
  deletedBranch: string | null = null,
) {
  const db = createAdminClient();
  const { data: row, error } = await db
    .from("repos")
    .select("id")
    .eq("github_repo_id", repo.id)
    .maybeSingle();
  if (error) throw error;
  if (!row) {
    // First event from a repo we haven't seen, e.g. the app was installed
    // before this code was deployed. Import everything once instead.
    await importRepo(installationId, repo);
    return;
  }
  if (numbers.length === 0) return;
  const octokit = await getGitHubApp().getInstallationOctokit(installationId);
  await syncAll(octokit, row.id, repo.full_name, numbers, activityAt, deletedBranch);
}

/** Remove the task of an issue that was deleted or moved to another repo. */
export async function removeTask(githubRepoId: number, issueNumber: number) {
  const db = createAdminClient();
  const { data: row, error } = await db
    .from("repos")
    .select("id")
    .eq("github_repo_id", githubRepoId)
    .maybeSingle();
  if (error) throw error;
  if (!row) return;
  const { error: deleteError } = await db
    .from("tasks")
    .delete()
    .eq("repo_id", row.id)
    .eq("number", issueNumber);
  if (deleteError) throw deleteError;
}

/** Sync several issues. One that fails is logged and doesn't stop the rest. */
async function syncAll(
  octokit: Octokit,
  repoId: number,
  fullName: string,
  numbers: number[],
  activityAt: Date | null,
  deletedBranch: string | null,
) {
  for (const n of numbers) {
    try {
      await syncIssue(octokit, repoId, fullName, n, activityAt, deletedBranch);
    } catch (err) {
      // e.g. a branch "99-x" when issue 99 doesn't exist
      console.error(`Could not sync ${fullName}#${n}`, err);
    }
  }
}

/** Re-read one issue from GitHub, work out its status and save the task. */
async function syncIssue(
  octokit: Octokit,
  repoId: number,
  fullName: string,
  issueNumber: number,
  activityAt: Date | null,
  deletedBranch: string | null,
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
  const linkedRefs = refs.filter(
    (r) => issueNumberFromBranch(r.ref.replace("refs/heads/", "")) === issueNumber,
  );
  const branches = linkedRefs.map((r) => ({ name: r.ref.replace("refs/heads/", ""), exists: true }));

  // PRs that come from such a branch or say they close this issue. A small team
  // has few PRs, so reading the latest 100 is simpler than GitHub search.
  const { data: prs } = await octokit.rest.pulls.list({
    owner, repo, state: "all", per_page: 100, sort: "updated", direction: "desc",
  });
  const linkedPrs = prs.filter((pr) =>
    linkedIssues(pr.head.ref, `${pr.title}\n${pr.body ?? ""}`).includes(issueNumber),
  );

  const status = computeStatus(
    {
      state: issue.state as "open" | "closed",
      reopenedAt: lastReopen ? new Date(lastReopen.created_at) : null,
    },
    branches,
    linkedPrs.map((pr) => ({
      state: pr.state as "open" | "closed",
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
      // Like GitHub, only count "Closes #n" when the PR goes into the main branch.
      closesIssue:
        pr.base.ref === pr.base.repo.default_branch &&
        closedIssues(`${pr.title}\n${pr.body ?? ""}`).includes(issueNumber),
    })),
  );

  // Last activity = newest commit, PR update or push we know of. Editing the
  // issue or importing the repo is not work, so it must not reset the
  // "stuck for 3 days" clock.
  const commitDates = [];
  for (const ref of linkedRefs) {
    const { data: commit } = await octokit.rest.git.getCommit({ owner, repo, commit_sha: ref.object.sha });
    commitDates.push(commit.committer.date);
  }
  const db = createAdminClient();
  const { data: saved, error: readError } = await db
    .from("tasks")
    .select("last_activity_at, dropped_at")
    .eq("repo_id", repoId)
    .eq("number", issueNumber)
    .maybeSingle();
  if (readError) throw readError;
  const lastActivity = latestDate([
    issue.created_at,
    lastReopen?.created_at,
    ...commitDates,
    ...linkedPrs.map((pr) => pr.updated_at),
    saved?.last_activity_at,
    activityAt?.toISOString(),
  ]);

  // Given up (#12): the assignee was removed, or the task's branch was deleted
  // without a merged PR. GitHub doesn't remember deleted branches, so we keep
  // the newest date we've seen. A later assign makes the task active again.
  const unassign = assignmentDates(events, issue.assignee != null);
  const branchDropped =
    deletedBranch &&
    issueNumberFromBranch(deletedBranch) === issueNumber &&
    !prs.some((pr) => pr.head.ref === deletedBranch && pr.merged_at)
      ? new Date().toISOString()
      : null;
  const droppedAt = latestDate([unassign.dropped_at, branchDropped, saved?.dropped_at]);

  const labels = issue.labels
    .map((l) => (typeof l === "string" ? l : l.name))
    .filter((name): name is string => !!name);

  const { error } = await db.from("tasks").upsert(
    {
      repo_id: repoId,
      number: issueNumber,
      title: issue.title,
      // GitHub login. The board can show the picture from github.com/<login>.png.
      assignee: issue.assignee?.login ?? null,
      status,
      // All label names: "non-code" and "stuck-after:7" change stuck detection (#12).
      labels,
      // The description. The task page reads its "- [ ] step" checklist with parseSteps().
      body: issue.body ?? null,
      last_activity_at: lastActivity,
      created_at: issue.created_at,
      updated_at: new Date().toISOString(),
      assigned_at: unassign.assigned_at,
      dropped_at: droppedAt,
    },
    { onConflict: "repo_id,number" },
  );
  if (error) throw error;
}
