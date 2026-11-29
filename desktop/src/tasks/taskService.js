import { uid } from "../core/constants.js";
import { isoToDn } from "../core/date.js";

const PRIORITIES = new Set(["HIGH", "MED", "LOW"]);

export function getSubtaskStats(task) {
  const subs = Array.isArray(task?.subtasks) ? task.subtasks : [];
  const total = subs.length;
  const done = subs.filter((s) => s.done).length;
  return {
    total,
    done,
    indeterminate: !task?.done && done > 0 && done < total
  };
}

export function createDeck(categories, { name, deadline = false, color = "" }) {
  const cleanName = String(name || "").trim() || "New Deck";
  const deck = {
    id: uid(),
    name: cleanName,
    deadline: !!deadline,
    color: color || "",
    span: 1,
    priorityFrame: false,
    collapsed: false,
    order: categories.length,
    tasks: []
  };
  return { categories: [...categories, deck], deck };
}

export function renameDeck(categories, deckId, nextName) {
  const clean = String(nextName || "").trim();
  if (!clean) return categories;
  return categories.map((c) => (c.id === deckId ? { ...c, name: clean } : c));
}

export function updateDeckFlags(categories, deckId, patch) {
  return categories.map((c) => {
    if (c.id !== deckId) return c;
    return {
      ...c,
      ...(patch.span !== undefined ? { span: patch.span === 2 ? 2 : 1 } : {}),
      ...(patch.priorityFrame !== undefined ? { priorityFrame: !!patch.priorityFrame } : {}),
      ...(patch.collapsed !== undefined ? { collapsed: !!patch.collapsed } : {}),
      ...(patch.color !== undefined ? { color: patch.color || "" } : {}),
      ...(patch.deadline !== undefined ? { deadline: !!patch.deadline } : {})
    };
  });
}

export function reorderDecks(categories, fromId, toId) {
  if (fromId === toId) return categories;
  const list = [...categories];
  const fromIdx = list.findIndex((c) => c.id === fromId);
  const toIdx = list.findIndex((c) => c.id === toId);
  if (fromIdx < 0 || toIdx < 0) return categories;
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  return list.map((c, idx) => ({ ...c, order: idx }));
}

/**
 * Safe deck deletion: when another deck exists and `migrateTasks` is true,
 * tasks are safely moved to the first remaining deck so user tasks are never lost.
 */
export function deleteDeck(categories, deckId, { migrateTasks = true } = {}) {
  const target = categories.find((c) => c.id === deckId);
  if (!target) return categories;
  const remaining = categories.filter((c) => c.id !== deckId);
  if (migrateTasks && target.tasks.length && remaining.length) {
    remaining[0] = {
      ...remaining[0],
      tasks: [...remaining[0].tasks, ...target.tasks]
    };
  }
  return remaining.map((c, idx) => ({ ...c, order: idx }));
}

export function addTaskToDeck(
  categories,
  deckId,
  { title, priority = "MED", due = null, dueTime = "", alert = true, color = "" }
) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return { categories, task: null };
  const task = {
    id: uid(),
    title: cleanTitle,
    done: false,
    due: due || null,
    dueTime: dueTime || "",
    alert: alert !== false,
    color: color || "",
    priority: PRIORITIES.has(priority) ? priority : "MED",
    subtasks: []
  };
  const next = categories.map((c) =>
    c.id === deckId ? { ...c, tasks: [...c.tasks, task] } : c
  );
  return { categories: next, task };
}

export function toggleTaskDone(categories, taskId) {
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t))
  }));
}

export function updateTask(categories, taskId, patch) {
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        ...(patch.title !== undefined ? { title: String(patch.title).trim() || t.title } : {}),
        ...(patch.priority !== undefined && PRIORITIES.has(patch.priority)
          ? { priority: patch.priority }
          : {}),
        ...(patch.due !== undefined ? { due: patch.due || null } : {}),
        ...(patch.dueTime !== undefined ? { dueTime: patch.dueTime || "" } : {}),
        ...(patch.alert !== undefined ? { alert: !!patch.alert } : {}),
        ...(patch.color !== undefined ? { color: patch.color || "" } : {})
      };
    })
  }));
}

export function deleteTask(categories, taskId) {
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.filter((t) => t.id !== taskId)
  }));
}

export function addSubtask(categories, taskId, text) {
  const clean = String(text || "").trim();
  if (!clean) return categories;
  const st = { id: uid(), text: clean, done: false };
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.map((t) =>
      t.id === taskId ? { ...t, subtasks: [...(t.subtasks || []), st] } : t
    )
  }));
}

export function toggleSubtask(categories, taskId, subtaskId) {
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.map((t) => {
      if (t.id !== taskId) return t;
      const subtasks = (t.subtasks || []).map((st) =>
        st.id === subtaskId ? { ...st, done: !st.done } : st
      );
      const allDone = subtasks.length > 0 && subtasks.every((st) => st.done);
      return { ...t, subtasks, done: allDone ? true : (t.done && allDone) };
    })
  }));
}

export function deleteSubtask(categories, taskId, subtaskId) {
  return categories.map((c) => ({
    ...c,
    tasks: c.tasks.map((t) =>
      t.id === taskId
        ? { ...t, subtasks: (t.subtasks || []).filter((st) => st.id !== subtaskId) }
        : t
    )
  }));
}

export function moveTask(categories, taskId, targetDeckId, targetIndex = null) {
  let found = null;
  const stripped = categories.map((c) => {
    const idx = c.tasks.findIndex((t) => t.id === taskId);
    if (idx < 0) return c;
    found = c.tasks[idx];
    const nextTasks = [...c.tasks];
    nextTasks.splice(idx, 1);
    return { ...c, tasks: nextTasks };
  });
  if (!found) return categories;

  return stripped.map((c) => {
    if (c.id !== targetDeckId) return c;
    const nextTasks = [...c.tasks];
    if (typeof targetIndex === "number" && targetIndex >= 0 && targetIndex <= nextTasks.length) {
      nextTasks.splice(targetIndex, 0, found);
    } else {
      nextTasks.push(found);
    }
    return { ...c, tasks: nextTasks };
  });
}

export function findTaskById(categories, taskId) {
  for (const c of categories) {
    const t = c.tasks.find((x) => x.id === taskId);
    if (t) return { task: t, deck: c };
  }
  return null;
}

export function tasksDueOn(categories, dayNum) {
  const out = [];
  for (const c of categories) {
    for (const t of c.tasks) {
      if (t.due && isoToDn(t.due) === dayNum) {
        out.push({
          id: t.id,
          title: t.title,
          done: t.done,
          cat: c.name,
          deckId: c.id,
          priority: t.priority,
          color: t.color,
          dueTime: t.dueTime,
          ref: t
        });
      }
    }
  }
  return out;
}

export function tasksDueBetween(categories, startDn, endDn) {
  const out = [];
  for (const c of categories) {
    for (const t of c.tasks) {
      if (!t.due) continue;
      const n = isoToDn(t.due);
      if (n !== null && n >= startDn && n <= endDn) {
        out.push({
          id: t.id,
          title: t.title,
          dn: n,
          done: t.done,
          cat: c.name,
          deckId: c.id,
          priority: t.priority,
          color: t.color,
          dueTime: t.dueTime,
          ref: t
        });
      }
    }
  }
  return out;
}
