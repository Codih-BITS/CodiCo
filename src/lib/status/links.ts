// Helpers that find which issue a branch or pull request belongs to.
// Pure functions: text in, issue numbers out. No GitHub calls, no database.

/**
 * Branch names follow our rule "<issue-number>-short-name", e.g. "12-login-page".
 * Returns 12 for that branch, or null if the name doesn't start with a number.
 */
export function issueNumberFromBranch(branchName: string): number | null {
  const match = /^(\d+)-/.exec(branchName);
  return match ? Number(match[1]) : null;
}

/** Every "#12"-style mention in a PR title or body, without duplicates. */
export function mentionedIssues(text: string): number[] {
  const numbers = [...text.matchAll(/(?:^|[^\w&])#(\d+)\b/g)].map((m) => Number(m[1]));
  return [...new Set(numbers)];
}

/**
 * Issues a PR will close when merged. GitHub's closing keywords are
 * close(s/d), fix(es/ed) and resolve(s/d), followed by "#<number>".
 * https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue
 */
export function closedIssues(text: string): number[] {
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)\b/gi;
  const numbers = [...text.matchAll(re)].map((m) => Number(m[1]));
  return [...new Set(numbers)];
}
