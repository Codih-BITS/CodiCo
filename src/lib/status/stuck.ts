// Stuck detection: decide whether a task needs a human to look at it.
// Pure function: "now" is passed in and nothing is stored, so the answer is
// recalculated from the dates each time (and so a task stops being stuck by itself
// when someone picks it up).

import type { TaskStatus } from "./compute-status";

export type StuckReason =
  | "no_activity" // In progress, but no sign of work for the stuck limit
  | "not_started" // To do for the stuck limit, someone is assigned but has not started
  | "unassigned" // To do for the stuck limit and nobody has picked it up
  | "dropped"; // someone gave it up (unassigned, or branch deleted without merge)

export type StuckInput = {
  status: TaskStatus;
  labels: string[];
  createdAt: Date;
  /** true if someone is assigned right now (assignedAt alone can't tell: it stays after an unassign). */
  isAssigned: boolean;
  /** When someone was last assigned. Restarts the clock. */
  assignedAt?: Date | null;
  /** Later of: when the assignee was removed, when the branch was deleted unmerged. */
  droppedAt?: Date | null;
  /** Last commit, PR update or comment. */
  lastActivityAt?: Date | null;
};

/** Used when a team has not chosen its own limit. */
export const DEFAULT_STUCK_AFTER_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

const isValidDays = (n: number) => Number.isFinite(n) && n > 0;

/**
 * Reads a task's own limit from a GitHub label like "stuck-after:7" (7 days).
 * Any capitals, fractions like "stuck-after:0.5" allowed. Labels with a bad number
 * are ignored. If several are set, the smallest wins: a missed alert is worse than
 * a false one. Returns null when the task has no valid label.
 */
export function stuckLimitFromLabels(labels: string[]): number | null {
  let smallest: number | null = null;
  for (const label of labels) {
    const match = /^stuck-after:\s*(\d+(?:\.\d+)?)$/i.exec(label.trim());
    if (!match) continue;
    const days = Number(match[1]);
    if (isValidDays(days) && (smallest === null || days < smallest)) smallest = days;
  }
  return smallest;
}

/**
 * Returns why the task is stuck, or null if it is fine.
 * The limit is chosen in this order: the task's "stuck-after:N" label, then
 * teamStuckAfterDays, then 3 days. A missing, zero, negative or non-number team
 * value falls back to the default, so one bad setting can't make every task
 * stuck at once.
 */
export function checkStuck(
  task: StuckInput,
  now: Date,
  teamStuckAfterDays: number = DEFAULT_STUCK_AFTER_DAYS,
): StuckReason | null {
  const days =
    stuckLimitFromLabels(task.labels) ??
    (isValidDays(teamStuckAfterDays) ? teamStuckAfterDays : DEFAULT_STUCK_AFTER_DAYS);
  const stuckAfterMs = days * DAY_MS;

  if (task.status === "done") return null;
  if (task.labels.some((l) => l.toLowerCase() === "non-code")) return null;

  const idleMs = (since: Date) => now.getTime() - since.getTime();

  if (task.status === "in_progress") {
    // Missing activity date counts as stuck: a missed alert is worse than a false one.
    if (!task.lastActivityAt) return "no_activity";
    return idleMs(task.lastActivityAt) >= stuckAfterMs ? "no_activity" : null;
  }

  // To do. Dropped beats the wait, unless someone took it again afterwards.
  const { assignedAt, droppedAt } = task;
  if (droppedAt && (!assignedAt || droppedAt.getTime() > assignedAt.getTime())) {
    return "dropped";
  }

  // The clock restarts whenever someone is assigned.
  const waitingSince = assignedAt && assignedAt > task.createdAt ? assignedAt : task.createdAt;
  if (idleMs(waitingSince) < stuckAfterMs) return null;
  return task.isAssigned ? "not_started" : "unassigned";
}
