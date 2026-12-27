// Turns a row of the "tasks" table into the input checkStuck() needs.
// Pure function: the caller reads the database. If a column is renamed, this is
// the only place in the stuck check that has to change.

import type { TaskStatus } from "./compute-status";
import type { StuckInput } from "./stuck";

/** The columns the stuck check reads. Supabase sends dates as text, not Date objects. */
export type TaskRow = {
  status: TaskStatus;
  labels: string[];
  /** GitHub username, or null when nobody is assigned. */
  assignee: string | null;
  /** When the GitHub issue was opened, not when we imported it. */
  created_at: string;
  assigned_at: string | null;
  dropped_at: string | null;
  last_activity_at: string | null;
};

// new Date(null) is 1 January 1970, not "no date", so null needs its own case.
const toDate = (text: string | null) => (text === null ? null : new Date(text));

export function stuckInputFromRow(row: TaskRow): StuckInput {
  return {
    status: row.status,
    labels: row.labels,
    createdAt: new Date(row.created_at),
    isAssigned: row.assignee !== null,
    assignedAt: toDate(row.assigned_at),
    droppedAt: toDate(row.dropped_at),
    lastActivityAt: toDate(row.last_activity_at),
  };
}
