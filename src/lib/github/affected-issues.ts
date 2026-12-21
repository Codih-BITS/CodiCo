import { issueNumberFromBranch, mentionedIssues } from "@/lib/status/links";

/* eslint-disable @typescript-eslint/no-explicit-any -- webhook payloads are large; we read a few fields */

/**
 * Given a webhook event, which issue numbers might have changed status?
 * Pure function so it can be tested with sample payloads.
 */
export function affectedIssues(event: string, payload: any): number[] {
  const found = new Set<number>();
  const addBranch = (name: string | undefined) => {
    const n = name ? issueNumberFromBranch(name) : null;
    if (n !== null) found.add(n);
  };

  switch (event) {
    case "issues":
      // GitHub also calls PRs "issues"; those come through "pull_request" instead.
      if (payload.issue && !payload.issue.pull_request) found.add(payload.issue.number);
      break;
    case "create": // a branch was created
      if (payload.ref_type === "branch") addBranch(payload.ref);
      break;
    case "push": // also fires when a branch is deleted (payload.deleted)
      addBranch(payload.ref?.replace(/^refs\/heads\//, ""));
      break;
    case "pull_request": {
      const pr = payload.pull_request ?? {};
      addBranch(pr.head?.ref);
      for (const n of mentionedIssues(`${pr.title ?? ""}\n${pr.body ?? ""}`)) found.add(n);
      break;
    }
  }
  return [...found];
}
