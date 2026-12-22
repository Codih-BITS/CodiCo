// Dates the stuck rule (#12) needs, worked out from GitHub data.
// Pure functions: no GitHub calls, no database.

/** The newest of some date strings, as an ISO string. Skips missing ones. */
export function latestDate(dates: (string | null | undefined)[]): string | null {
  const times = dates.filter((d) => d != null).map((d) => new Date(d).getTime());
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
}

/**
 * When the issue was last assigned, and when it was given up. GitHub's issue
 * object doesn't say, but its event history has "assigned" and "unassigned".
 * If anyone is still assigned, nobody gave it up.
 */
export function assignmentDates(
  events: { event: string; created_at: string }[],
  isAssigned: boolean,
) {
  const last = (name: string) =>
    latestDate(events.filter((e) => e.event === name).map((e) => e.created_at));
  return {
    assigned_at: last("assigned"),
    dropped_at: isAssigned ? null : last("unassigned"),
  };
}
