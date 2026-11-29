/**
 * Pointer-capture Drag & Drop for T06 Tasks Studio:
 * - Drag [data-deck-handle] to reorder category decks
 * - Drag [data-task-handle] to reorder tasks or move tasks across decks
 * - Press Escape to cancel drag cleanly
 */
export function attachDeckDragController(mountEl, { onReorderDeck, onMoveTask }) {
  let drag = null;

  function clearClasses() {
    document.documentElement.classList.remove("is-deck-dragging");
    mountEl.querySelectorAll(".is-drag-source, .drop-before, .drop-after, .task-drop-over, .task-drop-before, .task-drop-after").forEach((el) => {
      el.classList.remove("is-drag-source", "drop-before", "drop-after", "task-drop-over", "task-drop-before", "task-drop-after");
      el.style.transform = "";
    });
  }

  function cancelDrag() {
    if (!drag) return;
    try { drag.handle.releasePointerCapture(drag.pointerId); } catch {}
    clearClasses();
    drag = null;
  }

  mountEl.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const deckHandle = e.target.closest("[data-deck-handle]");
    const taskHandle = e.target.closest("[data-task-handle]");
    if (!deckHandle && !taskHandle) return;

    const kind = deckHandle ? "deck" : "task";
    const handle = deckHandle || taskHandle;
    const id = deckHandle ? deckHandle.dataset.deckHandle : taskHandle.dataset.taskHandle;
    const card = kind === "deck"
      ? handle.closest("[data-deck-card]")
      : handle.closest("[data-task-card]");
    if (!card) return;

    e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch {}
    document.documentElement.classList.add("is-deck-dragging");
    card.classList.add("is-drag-source");

    drag = {
      kind,
      id,
      handle,
      card,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      targetDeckId: null,
      targetTaskId: null,
      placeAfter: false
    };
  });

  mountEl.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

    mountEl.querySelectorAll(".drop-before, .drop-after, .task-drop-over, .task-drop-before, .task-drop-after").forEach((el) => {
      el.classList.remove("drop-before", "drop-after", "task-drop-over", "task-drop-before", "task-drop-after");
    });

    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (!under) return;

    if (drag.kind === "deck") {
      const targetDeck = under.closest("[data-deck-card]");
      if (targetDeck && targetDeck.dataset.deckCard !== drag.id) {
        const rect = targetDeck.getBoundingClientRect();
        const after = e.clientX > rect.left + rect.width * 0.5;
        targetDeck.classList.add(after ? "drop-after" : "drop-before");
        drag.targetDeckId = targetDeck.dataset.deckCard;
        drag.placeAfter = after;
      } else {
        drag.targetDeckId = null;
      }
    } else {
      const targetTask = under.closest("[data-task-card]");
      const targetDeck = under.closest("[data-deck-dropzone]");
      if (targetTask && targetTask.dataset.taskCard !== drag.id) {
        const rect = targetTask.getBoundingClientRect();
        const after = e.clientY > rect.top + rect.height * 0.5;
        targetTask.classList.add(after ? "task-drop-after" : "task-drop-before");
        drag.targetDeckId = targetTask.dataset.deckId;
        drag.targetTaskId = targetTask.dataset.taskCard;
        drag.placeAfter = after;
      } else if (targetDeck) {
        targetDeck.classList.add("task-drop-over");
        drag.targetDeckId = targetDeck.dataset.deckDropzone;
        drag.targetTaskId = null;
        drag.placeAfter = true;
      } else {
        drag.targetDeckId = null;
        drag.targetTaskId = null;
      }
    }
  });

  function finishDrag(e) {
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    const d = drag;
    cancelDrag();
    if (d.kind === "deck" && d.targetDeckId && d.targetDeckId !== d.id) {
      onReorderDeck?.(d.id, d.targetDeckId);
    } else if (d.kind === "task" && d.targetDeckId) {
      onMoveTask?.(d.id, d.targetDeckId, d.targetTaskId, d.placeAfter);
    }
  }

  mountEl.addEventListener("pointerup", finishDrag);
  mountEl.addEventListener("pointercancel", cancelDrag);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drag) cancelDrag();
  });
}
