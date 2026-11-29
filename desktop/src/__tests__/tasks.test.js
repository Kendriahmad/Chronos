import { describe, expect, it } from "vitest";
import { dn } from "../core/date.js";
import {
  addSubtask,
  addTaskToDeck,
  createDeck,
  deleteDeck,
  getSubtaskStats,
  moveTask,
  reorderDecks,
  tasksDueOn,
  toggleSubtask,
  updateDeckFlags
} from "../tasks/taskService.js";

describe("tasks/taskService (T06 Category Decks + Subtasks)", () => {
  it("creates, configures, reorders, and safely deletes decks without losing tasks", () => {
    let { categories, deck: d1 } = createDeck([], { name: "Core", deadline: true });
    const res2 = createDeck(categories, { name: "Backlog" });
    categories = res2.categories;
    const d2 = res2.deck;

    categories = updateDeckFlags(categories, d1.id, { span: 2, priorityFrame: true });
    expect(categories[0].span).toBe(2);
    expect(categories[0].priorityFrame).toBe(true);

    categories = reorderDecks(categories, d2.id, d1.id);
    expect(categories.map((c) => c.id)).toEqual([d2.id, d1.id]);

    const added = addTaskToDeck(categories, d2.id, {
      title: "Migrate schema",
      priority: "HIGH",
      due: "2026-11-27"
    });
    categories = added.categories;

    // Deleting d2 migrates its task safely into remaining deck d1
    categories = deleteDeck(categories, d2.id, { migrateTasks: true });
    expect(categories).toHaveLength(1);
    expect(categories[0].id).toBe(d1.id);
    expect(categories[0].tasks).toHaveLength(1);
    expect(categories[0].tasks[0].title).toBe("Migrate schema");
  });

  it("tracks subtask indeterminate state and moves tasks cleanly across decks", () => {
    let { categories, deck: d1 } = createDeck([], { name: "Alpha" });
    const res2 = createDeck(categories, { name: "Beta" });
    categories = res2.categories;
    const d2 = res2.deck;

    const added = addTaskToDeck(categories, d1.id, { title: "Build Timer", due: "2026-11-27" });
    categories = added.categories;
    const tid = added.task.id;

    categories = addSubtask(categories, tid, "Worker beat");
    categories = addSubtask(categories, tid, "30s tick");

    let task = categories[0].tasks[0];
    expect(getSubtaskStats(task)).toEqual({ total: 2, done: 0, indeterminate: false });

    categories = toggleSubtask(categories, tid, task.subtasks[0].id);
    task = categories[0].tasks[0];
    expect(getSubtaskStats(task)).toEqual({ total: 2, done: 1, indeterminate: true });

    categories = toggleSubtask(categories, tid, task.subtasks[1].id);
    task = categories[0].tasks[0];
    expect(task.done).toBe(true);
    expect(getSubtaskStats(task)).toEqual({ total: 2, done: 2, indeterminate: false });

    // Cross-deck move
    categories = moveTask(categories, tid, d2.id, 0);
    expect(categories[0].tasks).toHaveLength(0);
    expect(categories[1].tasks[0].id).toBe(tid);

    expect(tasksDueOn(categories, dn(2026, 11, 27))).toHaveLength(1);
  });
});
