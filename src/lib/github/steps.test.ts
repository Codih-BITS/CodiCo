import { describe, expect, it } from "vitest";
import { parseSteps } from "./steps";

describe("parseSteps", () => {
  it("reads to-do and done steps in order", () => {
    const body = "Intro text\n\n- [ ] Write the migration\n- [x] Create the project\n- [X] Add keys";
    expect(parseSteps(body)).toEqual([
      { text: "Write the migration", done: false },
      { text: "Create the project", done: true },
      { text: "Add keys", done: true },
    ]);
  });

  it("accepts * and + bullets, numbered items, indents and Windows line ends", () => {
    expect(parseSteps("* [ ] a\r\n  + [x] b\r\n1. [ ] c\r\n2) [x] d")).toEqual([
      { text: "a", done: false },
      { text: "b", done: true },
      { text: "c", done: false },
      { text: "d", done: true },
    ]);
  });

  it("gives no steps for an issue without a checklist", () => {
    expect(parseSteps("Just a description.\n- a plain bullet")).toEqual([]);
    expect(parseSteps(null)).toEqual([]);
  });

  it("ignores empty boxes and checklists inside code blocks", () => {
    expect(parseSteps("- [ ]\n```\n- [ ] not a step\n```\n- [ ] real")).toEqual([
      { text: "real", done: false },
    ]);
  });
});
