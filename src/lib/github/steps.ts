// Task steps (PRD feature 4): the "- [ ] step" checklist in a GitHub issue.
// Pure function: issue text in, steps out. No GitHub calls, no database.

export type Step = { text: string; done: boolean };

/**
 * Reads the checklist from an issue description, in order.
 * "- [ ] Write the migration" is a step to do, "- [x] ..." a finished one.
 * "*" and "+" bullets and numbered items ("1. [ ]") work too, like on GitHub.
 * Lines inside ``` code blocks are skipped, since GitHub doesn't tick those.
 */
export function parseSteps(body: string | null | undefined): Step[] {
  const steps: Step[] = [];
  let inCode = false;
  for (const line of (body ?? "").split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
    if (match) steps.push({ text: match[2], done: match[1] !== " " });
  }
  return steps;
}
