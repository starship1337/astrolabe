/**
 * What a numbered task has to do with its scratchpad (player/scratchpad.ts): the place at its foot where the
 * scratchpad's button stands, and what the task says, for the window that covers it.
 */
import {
  CHECK_TAG,
  type ComponentManifest,
  DOC_TAG,
  fitsReference,
  PICTURES,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import type { TakenStyles } from './styled.js';

/** The class of what stands at a task's foot. */
export const FOOT = 'astl-pad';

/** The button that checks one question or a task, of the module that draws them (player/help.ts). */
const CHECK_BUTTON = '[part~="check-button"]';

/**
 * Puts `foot` at the end of `task`: in one row with the task's Check, or with that of its only question where it stands
 * last, else (`alone`, and wherever there is no such Check) in a row of its own. The focus stays in it.
 */
export function placeFoot(foot: HTMLElement, task: HTMLElement, alone: boolean): void {
  const last = task.lastElementChild === foot ? foot.previousElementSibling : task.lastElementChild;
  const its =
    last?.localName === CHECK_TAG ||
    (last?.matches('.astl-help') && task.querySelectorAll(CHECK_BUTTON).length === 1);
  const place = (alone || !its ? null : last?.querySelector(CHECK_BUTTON)?.parentElement) ?? task;
  if (foot.parentElement === place && foot.nextElementSibling === null) return;
  const focused = (foot.getRootNode() as Document | ShadowRoot).activeElement;
  const held = focused instanceof HTMLElement && foot.contains(focused) ? focused : null;
  place.append(foot);
  held?.focus({ preventScroll: true });
}

/** A mounted view as it came: what the player shows of it can be made once more, for another place. */
export interface ReadView {
  /** The view, cleaned; nothing in it works. */
  readonly fragment: DocumentFragment;
  /** The styles of its author. */
  readonly styles: TakenStyles | undefined;
  /** Draws on content what the player draws itself: frames, tasks, marks, charts. */
  dress(content: ParentNode): void;
}

/** The question of a component, in every type that asks one in its content. */
const PROMPT = 'astl-prompt';

/**
 * What the task at `place` of a view says, under `name`: its text and its pictures, with the look of the content
 * (`.canvas`). A field in a line leaves a gap there, and of a question of its own only what it asks stays: they are
 * worked on the page. A picture on a line of its own goes to the side, small.
 */
export function taskText(
  view: ReadView,
  place: number,
  name: HTMLElement,
  manifestOf: (tag: string) => ComponentManifest | undefined,
): HTMLElement {
  const task = view.fragment.querySelectorAll(TASK_TAG)[place] as Element;
  const shell = (element: Element): HTMLElement => {
    const copy = document.importNode(element, false) as HTMLElement;
    // The page has its ids; a diagram finds its nodes by these too.
    if (copy.id !== '') copy.dataset.id = copy.id;
    copy.removeAttribute('id');
    for (const [property, value] of view.styles?.get(element) ?? []) copy.style.setProperty(property, value);
    return copy;
  };
  const copyOf = (node: Node): Node | null => {
    if (!(node instanceof Element)) return document.importNode(node);
    if (node.localName === CHECK_TAG || node.localName === TASK_LABEL_TAG) return null;
    const manifest = manifestOf(node.localName);
    if (manifest?.display === 'inline') return document.createTextNode('…');
    // A component is never made again, only what it says: all of a callout, the prompt of a question.
    const says =
      manifest === undefined || (manifest.content === 'flow' && fitsReference(manifest))
        ? node
        : [...node.children].find(({ localName }) => localName === PROMPT);
    if (says === undefined) return null;
    const copy = manifest === undefined ? shell(node) : document.createElement('div');
    if (manifest !== undefined) copy.className = 'astl-pad-said';
    copy.append(...[...says.childNodes].flatMap((child) => copyOf(child) ?? []));
    return copy;
  };
  const text = copyOf(task) as HTMLElement;
  for (const attribute of ['number', 'level']) text.removeAttribute(attribute);
  const doc = shell(task.closest(DOC_TAG) as Element);
  doc.lang = task.closest('[lang]')?.getAttribute('lang') ?? '';
  doc.append(...picturesOf(text), name, text);
  const body = document.createElement('div');
  body.className = 'canvas';
  body.toggleAttribute('data-tight', true);
  body.append(doc);
  view.dress(body);
  // The marks name frames and tasks by ids the page has already. None is a landmark here: the window is what it is.
  for (const named of [text, ...body.querySelectorAll('[aria-labelledby]')]) named.removeAttribute('role');
  for (const attribute of ['aria-label', 'aria-describedby']) text.removeAttribute(attribute);
  for (const attribute of ['id', 'aria-labelledby', 'aria-controls'])
    for (const element of body.querySelectorAll(`[${attribute}]`)) element.removeAttribute(attribute);
  return body;
}

/** The pictures of a text that stand on a line of their own: each with its caption, or the paragraph it is all of. */
function picturesOf(text: HTMLElement): HTMLElement[] {
  const pictures = [...text.querySelectorAll<HTMLElement>(PICTURES)].flatMap((img) => {
    if (img.closest('table, li') !== null) return [];
    const figure = img.closest('figure');
    if (figure !== null) return [figure];
    const around = img.parentElement as HTMLElement;
    if (around === text) return [img];
    const alone = around.localName === 'p' && around.childElementCount === 1 && !around.textContent?.trim();
    return alone ? [around] : [];
  });
  for (const picture of pictures) picture.classList.add('astl-pad-picture');
  return pictures;
}
