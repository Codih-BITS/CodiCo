// Builds the text of the weekly summary that gets posted to Discord.
// Pure function: tasks in, text out. No AI, database or Discord calls here.

import type { TaskStatus } from "@/lib/status/compute-status";
import type { StuckReason } from "@/lib/status/stuck";

export type SummaryTask = {
  number: number;
  title: string;
  /** GitHub username, or null when nobody is assigned. */
  assignee: string | null;
  status: TaskStatus;
  /** What checkStuck() returned. */
  stuck: StuckReason | null;
};

/** Discord refuses messages longer than this. */
export const DISCORD_LIMIT = 2000;

const MAX_TASKS_PER_SECTION = 10;
const MAX_TEXT_LENGTH = 80; // for a task title or team name

const STUCK_TEXT: Record<StuckReason, string> = {
  no_activity: "no recent activity",
  not_started: "assigned but not started",
  unassigned: "nobody has picked it up",
  dropped: "was given up, needs someone",
};

/** Shortens long text, and stops characters like * and _ from changing the formatting. */
function clean(text: string): string {
  const letters = [...text]; // splits by whole characters, so an emoji is never cut in half
  const short =
    letters.length > MAX_TEXT_LENGTH ? letters.slice(0, MAX_TEXT_LENGTH - 1).join("") + "…" : text;
  return short.replace(/[\\*_~`|[\]]/g, "\\$&");
}

function taskLine(task: SummaryTask): string {
  const who = task.assignee ? clean(task.assignee) : "nobody assigned";
  const why = task.stuck ? `: ${STUCK_TEXT[task.stuck]}` : "";
  return `- #${task.number} ${clean(task.title)} (${who})${why}`;
}

function section(heading: string, tasks: SummaryTask[], maxTasks: number): string | null {
  if (tasks.length === 0) return null;
  const lines = tasks.slice(0, maxTasks).map(taskLine);
  if (tasks.length > maxTasks) lines.push(`- …and ${tasks.length - maxTasks} more`);
  return [`**${heading} (${tasks.length})**`, ...lines].join("\n");
}

/**
 * Pass every open task, plus only the done tasks that were finished this week.
 * Each task appears once: a stuck task is listed under "Stuck" and nowhere else.
 */
export function buildSummary(teamName: string, tasks: SummaryTask[]): string {
  const title = `**Weekly summary for ${clean(teamName)}**`;
  if (tasks.length === 0) return `${title}\n\nNo tasks to report this week.`;

  const done = tasks.filter((t) => t.status === "done");
  const open = tasks.filter((t) => t.status !== "done");
  const stuck = open.filter((t) => t.stuck);
  const inProgress = open.filter((t) => !t.stuck && t.status === "in_progress");
  const next = open.filter((t) => !t.stuck && t.status === "todo");

  const build = (maxTasks: number) =>
    [
      title,
      section("Done", done, maxTasks),
      section("In progress", inProgress, maxTasks),
      section("Stuck", stuck, maxTasks),
      section("Up next", next, maxTasks),
    ]
      .filter((part) => part !== null)
      .join("\n\n");

  // Too long for Discord? List fewer tasks per section until it fits.
  let maxTasks = MAX_TASKS_PER_SECTION;
  let text = build(maxTasks);
  while (text.length > DISCORD_LIMIT && maxTasks > 1) {
    maxTasks--;
    text = build(maxTasks);
  }
  return text;
}
