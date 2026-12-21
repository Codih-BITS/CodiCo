// Stuck detection: decide whether a task needs a human to look at it.
// Pure function: "now" is passed in and nothing is stored, so the answer is
// recalculated from the dates each time (and so a task stops being stuck by itself
// when someone picks it up).

import type { TaskStatus } from "./compute-status";

export type StuckReason =
  | "no_activity" // In progress, but no sign of work for 3 days
  | "not_started" // To do for 3 days, someone is assigned but has not started
  | "unassigned" // To do for 3 days and nobody has picked it up
  | "dropped"; // someone gave it up (unassigned, or branch deleted without merge)

export type StuckInput = {
  status: TaskStatus;
  labels: string[];
  createdAt: Date;
  /** true if someone is assigned right now (assignedAt alone can't tell: it stays after an unassign). */
  isAssigned: boolean;
  /** When someone was last assigned. Restarts the 3-day clock. */
  assignedAt?: Date | null;
  /** Later of: when the assignee was removed, when the branch was deleted unmerged. */
  droppedAt?: Date | null;
  /** Last commit, PR update or comment. */
  lastActivityAt?: Date | null;
};

export const STUCK_AFTER_MS = 72 * 60 * 60 * 1000; // 3 days

/** Returns why the task is stuck, or null if it is fine. */
export function checkStuck(task: StuckInput, now: Date): StuckReason | null {
  if (task.status === "done") return null;
  if (task.labels.some((l) => l.toLowerCase() === "non-code")) return null;

  const idleMs = (since: Date) => now.getTime() - since.getTime();

  if (task.status === "in_progress") {
    // Missing activity date counts as stuck: a missed alert is worse than a false one.
    if (!task.lastActivityAt) return "no_activity";
    return idleMs(task.lastActivityAt) >= STUCK_AFTER_MS ? "no_activity" : null;
  }

  // To do. Dropped beats the 3-day wait, unless someone took it again afterwards.
  const { assignedAt, droppedAt } = task;
  if (droppedAt && (!assignedAt || droppedAt.getTime() > assignedAt.getTime())) {
    return "dropped";
  }

  // The clock restarts whenever someone is assigned.
  const waitingSince = assignedAt && assignedAt > task.createdAt ? assignedAt : task.createdAt;
  if (idleMs(waitingSince) < STUCK_AFTER_MS) return null;
  return task.isAssigned ? "not_started" : "unassigned";
}
