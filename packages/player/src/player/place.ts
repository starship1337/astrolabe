/**
 * Where what the player puts under a question goes: its help, what to compare an open answer with, a teacher's points.
 */

/**
 * What holds blocks: a page, a column, a frame, a task, a sub-task, a step, what to get ready for steps or a margin
 * note, and the body the player puts a sub-task's content in beside its letter (`markTasks`), where its rows go too, not
 * beside it.
 */
export const holds = (el: Element): boolean =>
  /^astl-(page|column|doc|box|task|subtask|step|materials|note)$/.test(el.localName) ||
  el.classList.contains('astl-subtask-body');

/** What the player puts under a question, by its class. */
export const ROWS = '.astl-help, .astl-rubric, .astl-teacher-points';

/** Where an element's row goes: after the block of the page (or column, frame, task, step or note) that holds it. */
export function anchorOf(element: Element): Element {
  let anchor = element;
  while (anchor.parentElement !== null && !holds(anchor.parentElement)) anchor = anchor.parentElement;
  return anchor;
}

/**
 * What a floated or placed block writes of its place: its row takes the same, and clears the float. `margin` brings a
 * centring an author wrote as `margin: 0 auto`, which the style keeps as the four sides.
 */
const PLACING = [
  'float',
  'width',
  'inline-size',
  'max-width',
  'max-inline-size',
  'margin',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
];

/** Whether a block floats or is placed (`PLACING`): what goes beside it then stays in its row. */
export function placed(anchor: Element): boolean {
  return anchor instanceof HTMLElement && PLACING.some((name) => anchor.style.getPropertyValue(name) !== '');
}

/** Gives a row the place of the block it follows. */
export function place(box: HTMLElement, anchor: Element): void {
  if (!(anchor instanceof HTMLElement)) return;
  for (const name of PLACING) {
    const value = anchor.style.getPropertyValue(name);
    if (value !== '') box.style.setProperty(name, value);
  }
  const float = anchor.style.getPropertyValue('float');
  if (float !== '' && float !== 'none') box.style.setProperty('clear', float);
}

/** Takes its place from a copy of a block: the copy goes into a row, which has it. */
export function unplace(copy: HTMLElement): void {
  for (const name of PLACING) copy.style.removeProperty(name);
}
