import { esc } from "../../core/date.js";
import { getSubtaskStats } from "../../tasks/taskService.js";

const GRIP_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="3.5" r="1.3"/><circle cx="11" cy="3.5" r="1.3"/><circle cx="5" cy="8" r="1.3"/><circle cx="11" cy="8" r="1.3"/><circle cx="5" cy="12.5" r="1.3"/><circle cx="11" cy="12.5" r="1.3"/></svg>`;
const HG_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polygon points="5,3 19,3 13,12 19,21 5,21 11,12"/></svg>`;
const TRASH_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`;
const bellSVG = (on) => `<svg width="13" height="13" viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;

export function renderTasksView(state, ui) {
  const q = (ui.taskSearch || "").trim().toLowerCase();
  const decks = state.categories;
  const visibleDecks = ui.activeDeckId === "ALL" ? decks : decks.filter((d) => d.id === ui.activeDeckId);

  const allTasks = decks.flatMap((d) => d.tasks);
  const totalDone = allTasks.filter((t) => t.done).length;
  const totalOpen = allTasks.length - totalDone;

  const cols = state.taskDeckColumns || 2;
  const gridColsClass =
    cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1 md:grid-cols-2";

  function filteredTasks(deck) {
    return deck.tasks.filter((t) => {
      if (ui.taskFilter === "OPEN" && t.done) return false;
      if (ui.taskFilter === "DONE" && !t.done) return false;
      if (["HIGH", "MED", "LOW"].includes(ui.taskFilter) && t.priority !== ui.taskFilter) return false;
      if (q) {
        const hit =
          t.title.toLowerCase().includes(q) ||
          (t.subtasks || []).some((s) => s.text.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }

  return `
    <div class="tab-enter w-full flex flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line-red)] pb-4">
        <div>
          <div class="text-xs font-mono-num tracking-[0.22em] text-[var(--crimson-vivid)] uppercase">CATEGORY DECKS · DRAG TO ARRANGE</div>
          <div class="flex flex-wrap items-baseline gap-3 mt-0.5">
            <h2 class="text-3xl font-bold tracking-wider uppercase" style="font-family: var(--font-display);">TASKS</h2>
            <span class="text-xs font-mono-num text-[var(--ash)]">${totalDone}/${allTasks.length} DONE · ${totalOpen} OPEN · ${decks.length} DECKS</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-action="tasks-toggle-shelf" class="arc-btn ${state.taskShelfOpen ? "active" : ""}" aria-pressed="${state.taskShelfOpen}">
            ${state.taskShelfOpen ? "SHELF: ON" : "SHELF: OFF"}
          </button>
          <div class="inline-flex border border-[var(--line)] bg-[var(--surface)]" role="group" aria-label="Deck grid columns">
            ${[1, 2, 3].map((n) => `
              <button type="button" data-action="tasks-cols" data-cols="${n}" class="px-2.5 py-1.5 text-xs font-mono-num font-bold transition ${cols === n ? "bg-[var(--bone)] text-[var(--void)]" : "text-[var(--ash)] hover:text-[var(--bone)]"}">
                ${n} COL
              </button>
            `).join("")}
          </div>
          <button type="button" data-action="tasks-toggle-new-deck" class="arc-btn-primary clip-slash">
            ${ui.showNewDeck ? "CLOSE" : "+ NEW DECK"}
          </button>
        </div>
      </div>

      ${ui.showNewDeck ? `
        <form data-form="new-deck" class="card-persona-red p-4 flex flex-wrap items-end gap-3">
          <div class="flex-1 min-w-[200px]">
            <label for="new-deck-name" class="block text-xs font-mono-num uppercase text-[var(--ash)] mb-1">New Deck Name</label>
            <input id="new-deck-name" name="deckName" type="text" placeholder="e.g. Core, Study, Reading..." class="w-full bg-[var(--void)] border border-[var(--crimson)] px-3 py-2 text-xs text-[var(--bone)]" />
          </div>
          <button type="submit" class="arc-btn-primary clip-slash">CREATE DECK</button>
        </form>
      ` : ""}

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter tasks">
          ${["ALL", "OPEN", "HIGH", "MED", "LOW", "DONE"].map((p) => `
            <button type="button" data-action="tasks-filter" data-filter="${p}" class="arc-btn !py-1 !px-2.5 ${ui.taskFilter === p ? "active" : ""}">${p}</button>
          `).join("")}
        </div>
        <div>
          <label for="tasks-deck-search" class="sr-only">Search tasks</label>
          <input id="tasks-deck-search" type="search" value="${esc(ui.taskSearch)}" data-action="tasks-search" placeholder="Search across decks..." class="bg-[var(--surface)] border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--bone)] w-48 focus:border-[var(--crimson-vivid)]" />
        </div>
      </div>

      ${decks.length === 0 ? `
        <div class="card-persona-red clip-tr p-8 text-center flex flex-col items-center gap-3">
          <div class="text-lg font-bold uppercase tracking-wider" style="font-family: var(--font-display);">No Category Decks Yet</div>
          <p class="text-xs text-[var(--ash)] max-w-md">Create your first category deck to organize tasks, subtasks, priorities, and deadlines.</p>
          <button type="button" data-action="tasks-toggle-new-deck" class="arc-btn-primary clip-slash">+ CREATE FIRST DECK</button>
        </div>
      ` : `
        <div class="grid grid-cols-1 ${state.taskShelfOpen ? "lg:grid-cols-12" : ""} gap-5 items-start">
          ${state.taskShelfOpen ? `
            <aside aria-label="Deck index shelf" class="lg:col-span-3 card-persona p-4 flex flex-col gap-2.5 lg:sticky lg:top-20">
              <div class="flex items-center justify-between border-b border-[var(--line)] pb-2">
                <span class="arc-label">DECK SHELF</span>
                <span class="text-xs font-mono-num text-[var(--ash)]">${decks.length}</span>
              </div>

              <button type="button" data-action="tasks-active-deck" data-deck-id="ALL" class="w-full text-left px-3 py-2 border flex items-center justify-between transition ${ui.activeDeckId === "ALL" ? "border-[var(--crimson-vivid)] bg-[var(--surface-2)] text-[var(--bone)]" : "border-[var(--line)] text-[var(--ash)] hover:text-[var(--bone)]"}">
                <span class="text-xs font-bold uppercase tracking-wider">ALL DECKS</span>
                <span class="text-xs font-mono-num">${totalOpen} OPEN</span>
              </button>

              ${decks.map((dk, dIdx) => {
                const dkDone = dk.tasks.filter((t) => t.done).length;
                const pct = dk.tasks.length ? Math.round((dkDone / dk.tasks.length) * 100) : 0;
                const isAct = ui.activeDeckId === dk.id;
                return `
                  <div class="border transition ${isAct ? "border-[var(--crimson-vivid)] bg-[var(--surface-2)]" : "border-[var(--line)] bg-[var(--void)]/60"}">
                    <div class="flex items-center gap-1 p-2">
                      <button type="button" data-action="tasks-active-deck" data-deck-id="${esc(dk.id)}" class="flex-1 min-w-0 text-left">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-bold uppercase tracking-wider truncate ${isAct ? "text-[var(--bone)]" : "text-[var(--ash)] hover:text-[var(--bone)]"}">${esc(dk.name)}</span>
                          <span class="text-[11px] font-mono-num text-[var(--ash)]">${dkDone}/${dk.tasks.length}</span>
                        </div>
                        <div class="mt-1.5 h-1 bg-white/10 overflow-hidden">
                          <div class="h-full" style="width:${pct}%; background: var(--crimson-vivid);"></div>
                        </div>
                      </button>
                      <div class="flex flex-col shrink-0">
                        <button type="button" data-action="deck-move" data-deck-id="${esc(dk.id)}" data-dir="-1" ${dIdx === 0 ? "disabled" : ""} class="px-1 text-[10px] leading-tight text-[var(--ash)] hover:text-[var(--bone)] disabled:opacity-30" aria-label="Move ${esc(dk.name)} up">▲</button>
                        <button type="button" data-action="deck-move" data-deck-id="${esc(dk.id)}" data-dir="1" ${dIdx === decks.length - 1 ? "disabled" : ""} class="px-1 text-[10px] leading-tight text-[var(--ash)] hover:text-[var(--bone)] disabled:opacity-30" aria-label="Move ${esc(dk.name)} down">▼</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join("")}
            </aside>
          ` : ""}

          <div class="${state.taskShelfOpen ? "lg:col-span-9" : ""} grid ${gridColsClass} gap-4 items-start">
            ${visibleDecks.map((dk) => {
              const items = filteredTasks(dk);
              const dkDone = dk.tasks.filter((t) => t.done).length;
              const spanClass = ui.activeDeckId !== "ALL" || cols === 1 ? "" : dk.span === 2 ? "md:col-span-2" : "";
              const isRenaming = ui.renamingDeckId === dk.id;
              const globalIdx = decks.findIndex((x) => x.id === dk.id);

              return `
                <section data-deck-card="${esc(dk.id)}" data-deck-dropzone="${esc(dk.id)}" class="deck-card ${dk.priorityFrame ? "card-persona-red" : "card-persona"} clip-tr p-4 flex flex-col gap-3 ${spanClass}">
                  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                      <button type="button" data-deck-handle="${esc(dk.id)}" class="drag-handle w-7 h-7 shrink-0" title="Drag deck to reorder" aria-label="Drag deck ${esc(dk.name)}">${GRIP_SVG}</button>
                      ${isRenaming ? `
                        <form data-form="rename-deck" data-deck-id="${esc(dk.id)}" class="flex items-center gap-1.5 flex-1 min-w-0">
                          <input id="rename-deck-inp" name="deckName" type="text" value="${esc(dk.name)}" class="flex-1 min-w-0 bg-[var(--void)] border border-[var(--crimson-vivid)] px-2 py-1 text-xs text-[var(--bone)]" />
                          <button type="submit" class="arc-btn-primary !py-1 !px-2 text-[11px]">OK</button>
                        </form>
                      ` : `
                        <div class="min-w-0">
                          <h3 class="text-base font-bold uppercase tracking-wider truncate" style="font-family: var(--font-display); color: ${dk.priorityFrame ? "var(--crimson-vivid)" : "var(--bone)"};">${esc(dk.name)}</h3>
                          <span class="text-[11px] font-mono-num text-[var(--ash)]">${dkDone}/${dk.tasks.length} DONE</span>
                        </div>
                      `}
                    </div>

                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" data-action="deck-move" data-deck-id="${esc(dk.id)}" data-dir="-1" ${globalIdx === 0 ? "disabled" : ""} class="arc-btn !py-1 !px-1.5 text-[11px] disabled:opacity-30" aria-label="Move deck earlier">◀</button>
                      <button type="button" data-action="deck-move" data-deck-id="${esc(dk.id)}" data-dir="1" ${globalIdx === decks.length - 1 ? "disabled" : ""} class="arc-btn !py-1 !px-1.5 text-[11px] disabled:opacity-30" aria-label="Move deck later">▶</button>
                      ${cols > 1 && ui.activeDeckId === "ALL" ? `
                        <button type="button" data-action="deck-span" data-deck-id="${esc(dk.id)}" class="arc-btn !py-1 !px-1.5 text-[11px] font-mono-num ${dk.span === 2 ? "active" : ""}" title="Toggle 1x/2x width">${dk.span === 2 ? "2×" : "1×"}</button>
                      ` : ""}
                      <button type="button" data-action="deck-frame" data-deck-id="${esc(dk.id)}" class="arc-btn !py-1 !px-1.5 text-[11px] ${dk.priorityFrame ? "active" : ""}" title="Toggle priority frame" aria-label="Toggle priority frame">◆</button>
                      <button type="button" data-action="deck-rename" data-deck-id="${esc(dk.id)}" class="arc-btn !py-1 !px-1.5 text-[11px]" title="Rename deck" aria-label="Rename deck">✎</button>
                      <button type="button" data-action="deck-collapse" data-deck-id="${esc(dk.id)}" class="arc-btn !py-1 !px-1.5 text-[11px]" aria-expanded="${!dk.collapsed}">${dk.collapsed ? "▸" : "▾"}</button>
                      <button type="button" data-action="deck-delete" data-deck-id="${esc(dk.id)}" class="arc-btn !py-1 !px-1.5 text-[11px] hover:border-[var(--crimson-vivid)]" title="Delete deck" aria-label="Delete deck ${esc(dk.name)}">✕</button>
                    </div>
                  </div>

                  ${dk.collapsed ? `
                    <div class="flex items-center justify-between text-xs font-mono-num text-[var(--ash)] py-1">
                      <span>${dk.tasks.length - dkDone} open tasks hidden</span>
                      <button type="button" data-action="deck-collapse" data-deck-id="${esc(dk.id)}" class="underline text-[var(--bone)]">EXPAND</button>
                    </div>
                  ` : `
                    <form data-form="deck-add-task" data-deck-id="${esc(dk.id)}" class="flex gap-1.5">
                      <label for="deck-add-${esc(dk.id)}" class="sr-only">Add task to ${esc(dk.name)}</label>
                      <input id="deck-add-${esc(dk.id)}" name="title" type="text" placeholder="+ Add to ${esc(dk.name)}..." class="flex-1 min-w-0 bg-[var(--void)] border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--bone)] placeholder:text-[var(--ash)] focus:border-[var(--crimson-vivid)]" />
                      <select name="priority" aria-label="Task priority" class="bg-[var(--void)] border border-[var(--line)] px-2 py-1.5 text-xs font-mono-num text-[var(--bone)]">
                        <option value="HIGH">P1</option>
                        <option value="MED" selected>P2</option>
                        <option value="LOW">P3</option>
                      </select>
                      <button type="submit" class="arc-btn !py-1 !px-3">ADD</button>
                    </form>

                    ${items.length === 0 ? `
                      <div class="py-5 px-3 border border-dashed border-[var(--line)] text-center text-xs font-mono-num text-[var(--ash)]">
                        ${dk.tasks.length === 0 ? "Deck is empty. Add a task above or drag one here." : "No tasks match current filter."}
                      </div>
                    ` : `
                      <div class="flex flex-col gap-2">
                        ${items.map((t, tIdx) => {
                          const st = getSubtaskStats(t);
                          const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
                          const isBound = state.boundTaskId === t.id;
                          const isEditOpen = ui.editingTaskId === t.id;

                          return `
                            <article data-task-card="${esc(t.id)}" data-deck-id="${esc(dk.id)}" class="task-item-card p-3 bg-[var(--surface-2)] border ${isBound ? "border-[var(--crimson-vivid)]" : t.priority === "HIGH" && !t.done ? "border-[var(--line-red)]" : "border-[var(--line)]"} flex flex-col gap-2">
                              <div class="flex items-start justify-between gap-2">
                                <div class="flex items-start gap-1.5 flex-1 min-w-0">
                                  <button type="button" data-task-handle="${esc(t.id)}" class="drag-handle w-6 h-8 shrink-0 mt-0.5" title="Drag task" aria-label="Drag task ${esc(t.title)}">${GRIP_SVG}</button>
                                  <label class="arc-check-label flex-1 min-w-0">
                                    <input type="checkbox" class="arc-check" data-action="toggle-task" data-task-id="${esc(t.id)}" data-task-indeterminate="${st.indeterminate}" ${t.done ? "checked" : ""} />
                                    <span class="min-w-0">
                                      <span class="block text-xs sm:text-sm font-semibold break-words ${t.done ? "line-through text-[var(--ash)]" : "text-[var(--bone)]"}">${esc(t.title)}</span>
                                      <span class="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-[var(--ash)] mt-0.5">
                                        ${st.total ? `<span>SUBS ${st.done}/${st.total}</span>` : ""}
                                        ${t.due ? `<span>DUE ${esc(t.due)}${t.dueTime ? ` ${esc(t.dueTime)}` : ""}</span>` : ""}
                                        ${isBound ? `<span style="color: var(--crimson-vivid);">TIMER LINKED</span>` : ""}
                                      </span>
                                    </span>
                                  </label>
                                </div>

                                <div class="flex items-center gap-1 shrink-0">
                                  <button type="button" data-action="task-cycle-prio" data-task-id="${esc(t.id)}" class="prio-tag prio-${esc(t.priority)}" title="Cycle priority">
                                    ${t.priority === "HIGH" ? "P1" : t.priority === "MED" ? "P2" : "P3"}
                                  </button>
                                  <button type="button" data-action="bind-task" data-task-id="${isBound ? "" : esc(t.id)}" class="${isBound ? "arc-btn-primary" : "arc-btn"} !py-1 !px-2" title="${isBound ? "Unbind from Timer" : "Bind to Timer"}" aria-label="Bind ${esc(t.title)} to timer">${HG_SVG}</button>
                                  <button type="button" data-action="task-drawer" data-task-id="${esc(t.id)}" class="arc-btn !py-1 !px-2 ${isEditOpen ? "active" : ""}" aria-expanded="${isEditOpen}" aria-label="Options for ${esc(t.title)}">⋯</button>
                                </div>
                              </div>

                              ${st.total ? `<div class="h-1 bg-white/10 overflow-hidden" aria-hidden="true"><div class="h-full" style="width:${pct}%; background: var(--crimson-vivid);"></div></div>` : ""}

                              ${(t.subtasks || []).length ? `
                                <div class="pl-7 border-l border-[var(--line-red)] flex flex-col gap-0.5">
                                  ${t.subtasks.map((s) => `
                                    <div class="flex items-center justify-between gap-2">
                                      <label class="arc-check-label flex-1 min-w-0 !min-h-[30px]">
                                        <input type="checkbox" class="arc-check arc-check-sm" data-action="toggle-subtask" data-task-id="${esc(t.id)}" data-sub-id="${esc(s.id)}" ${s.done ? "checked" : ""} />
                                        <span class="text-xs break-words ${s.done ? "line-through text-[var(--ash)]" : "text-[var(--bone)]"}">${esc(s.text)}</span>
                                      </label>
                                      <button type="button" data-action="delete-subtask" data-task-id="${esc(t.id)}" data-sub-id="${esc(s.id)}" class="text-[var(--ash)] hover:text-[var(--crimson-vivid)] px-1 text-xs" aria-label="Remove subtask">✕</button>
                                    </div>
                                  `).join("")}
                                </div>
                              ` : ""}

                              ${isEditOpen ? `
                                <div class="pt-2.5 mt-1 border-t border-[var(--line)] flex flex-col gap-2.5 bg-[var(--void)]/60 p-2.5">
                                  <form data-form="add-subtask" data-task-id="${esc(t.id)}" class="flex gap-1.5">
                                    <input name="subtext" type="text" placeholder="Add subtask step..." class="flex-1 min-w-0 bg-[var(--void)] border border-[var(--line)] px-2.5 py-1 text-xs text-[var(--bone)]" />
                                    <button type="submit" class="arc-btn !py-1 !px-2.5 text-[11px]">+ SUB</button>
                                  </form>

                                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    <div>
                                      <label class="block text-[10px] font-mono-num uppercase text-[var(--ash)] mb-0.5">Due Date</label>
                                      <input type="date" value="${esc(t.due || "")}" data-action="task-field" data-task-id="${esc(t.id)}" data-field="due" class="w-full bg-[var(--void)] border border-[var(--line)] px-2 py-1 text-[11px] font-mono-num text-[var(--bone)]" />
                                    </div>
                                    <div>
                                      <label class="block text-[10px] font-mono-num uppercase text-[var(--ash)] mb-0.5">Time</label>
                                      <input type="time" value="${esc(t.dueTime || "")}" data-action="task-field" data-task-id="${esc(t.id)}" data-field="dueTime" class="w-full bg-[var(--void)] border border-[var(--line)] px-2 py-1 text-[11px] font-mono-num text-[var(--bone)]" />
                                    </div>
                                    <div class="col-span-2 sm:col-span-1">
                                      <label class="block text-[10px] font-mono-num uppercase text-[var(--ash)] mb-0.5">Move Deck</label>
                                      <select data-action="task-move-deck" data-task-id="${esc(t.id)}" class="w-full bg-[var(--void)] border border-[var(--line)] px-2 py-1 text-[11px] text-[var(--bone)]">
                                        ${decks.map((opt) => `<option value="${esc(opt.id)}" ${opt.id === dk.id ? "selected" : ""}>${esc(opt.name)}</option>`).join("")}
                                      </select>
                                    </div>
                                  </div>

                                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                                    <div class="flex items-center gap-1">
                                      <button type="button" data-action="task-nudge" data-task-id="${esc(t.id)}" data-deck-id="${esc(dk.id)}" data-dir="-1" ${tIdx === 0 ? "disabled" : ""} class="arc-btn !py-1 !px-2 text-[11px] disabled:opacity-30">▲ UP</button>
                                      <button type="button" data-action="task-nudge" data-task-id="${esc(t.id)}" data-deck-id="${esc(dk.id)}" data-dir="1" ${tIdx === items.length - 1 ? "disabled" : ""} class="arc-btn !py-1 !px-2 text-[11px] disabled:opacity-30">▼ DOWN</button>
                                      <button type="button" data-action="task-alert" data-task-id="${esc(t.id)}" class="arc-btn !py-1 !px-2 text-[11px] ${t.alert ? "active" : ""}" aria-pressed="${t.alert}">
                                        ${bellSVG(t.alert)} ${t.alert ? "ALERT ON" : "MUTED"}
                                      </button>
                                    </div>
                                    <button type="button" data-action="task-delete" data-task-id="${esc(t.id)}" class="arc-btn !py-1 !px-2 text-[11px] hover:border-[var(--crimson-vivid)]">
                                      ${TRASH_SVG} DELETE
                                    </button>
                                  </div>
                                </div>
                              ` : ""}
                            </article>
                          `;
                        }).join("")}
                      </div>
                    `}
                  `}
                </section>
              `;
            }).join("")}
          </div>
        </div>
      `}
    </div>
  `;
}
