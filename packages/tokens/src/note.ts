/**
 * The look of margin notes (`<astl-note>`): a small card with the label of its kind over what it holds, in text a little
 * smaller than the page's. A module of its own, as bubble.ts, for where notes are drawn (the player's module of notes,
 * the editor's surface); where a wide page puts them, and their arrows, are the player's.
 *
 * A note of no kind is outlined on the surface; a hint has the colour of a sticky note, a tip and what to get ready soft
 * ones, and `palette` 1 to 8 gives any of them that slot's. It keeps the ink of the page whatever the block it stands in
 * has, as its ground is its own. In high contrast its soft colours give way to a line in ink, in forced colours to the
 * system's; print keeps them.
 */
import { PALETTE } from './tokens.js';

/** The icon of each kind of note, by its name among those of frames (`BOX_ICON_PATHS`). */
export const NOTE_ICONS: Readonly<Record<string, string>> = {
  hint: 'tip',
  tip: 'star',
  materials: 'checklist',
};

/**
 * The rules of the notes in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none. The label (`.astl-note-label`, its icon in it)
 * stands in the note's head (`.astl-note-head`), its first child.
 */
export function noteCss(scope: string, hc: string | null): string {
  const n = `${scope} astl-note`;
  const soft = (when: string, ground: string) =>
    `${n}[${when}]{--astl-aside-ground:${ground};--astl-aside-line:transparent}`;
  return (
    `${n}{--astl-aside-ground:var(--astl-surface);--astl-aside-line:var(--astl-line);display:flow-root;clear:both;` +
    'box-sizing:border-box;margin-block:0 var(--astl-space-4);padding:.7rem 1rem .85rem;' +
    'border:var(--astl-outline-width) solid var(--astl-aside-line);border-radius:var(--astl-radius-m);' +
    'background:var(--astl-aside-ground);color:var(--astl-ink);font-size:.9em;line-height:1.5;' +
    'print-color-adjust:exact}' +
    soft("kind='hint'", 'var(--astl-note)') +
    soft("kind='tip'", 'var(--astl-palette-5-soft)') +
    soft("kind='materials'", 'var(--astl-accent-soft)') +
    PALETTE.map((_, i) => soft(`palette='${i + 1}'`, `var(--astl-palette-${i + 1}-soft)`)).join('') +
    `${n}>.astl-note-head+*{margin-block-start:0}${n}>:last-child{margin-block-end:0}` +
    `${n} .astl-note-label{display:flex;align-items:center;gap:.35em;margin-block-end:.2em;font-size:.95em;` +
    'font-weight:700}' +
    `${n} .astl-note-label>svg{flex:none;inline-size:1.15em;block-size:1.15em;fill:none;stroke:currentcolor;` +
    'stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    (hc === null ? '' : `${hc} astl-note{border-color:var(--astl-ink)}`) +
    `@media (forced-colors:active){${n}{border-color:CanvasText}}`
  );
}
