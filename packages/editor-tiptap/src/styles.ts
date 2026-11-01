/**
 * The built-in surface's stylesheet. Only `surface.ts` imports it, so it loads with TipTap, never in the first load of
 * `<astl-editor>` (whose own shadow styles are in `element.ts`).
 */
import { type CSSResult, css, unsafeCSS } from 'lit';

/** Class of the element the built-in surface mounts TipTap in, a light-DOM child of `<astl-editor>`. */
export const SURFACE_CLASS = 'astl-surface';

/**
 * The surface's own stylesheet, adopted by the document (or shadow root) that holds `<astl-editor>`, since the surface
 * lives in the light DOM. Generic: it styles atoms, blocks and pages, never a component type. A host themes it with the
 * `--astl-editor-*` custom properties (reference/editor.md, "Theming the surface"), each with today's token as its
 * fallback.
 */
const baseSurfaceStyles: CSSResult = css`
  .astl-surface {
    display: block;
    min-inline-size: 0;
  }
  .astl-surface .tiptap {
    box-sizing: border-box;
    min-block-size: 16rem;
    padding: var(--astl-editor-sheet-padding, var(--astl-space-4));
    border: var(--astl-outline-width) solid var(--astl-editor-sheet-border, var(--astl-outline));
    border-radius: var(--astl-editor-sheet-radius, var(--astl-radius-l));
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-content);
    line-height: var(--astl-line-height-content);
  }
  /* A host with a focus cue of its own (the card with the cursor) may set the sheet's ring to a quieter one. */
  .astl-surface .tiptap:focus-visible {
    outline: var(--astl-editor-sheet-focus-ring, var(--astl-focus-width) solid var(--astl-focus));
    outline-offset: var(--astl-focus-offset);
  }
  .astl-surface .astl-vh {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* What ProseMirror needs; TipTap would inject the same as a <style> element, which strict CSP blocks. */
  .astl-surface .ProseMirror {
    position: relative;
    overflow-wrap: break-word;
    white-space: pre-wrap;
    white-space: break-spaces;
    font-variant-ligatures: none;
    font-feature-settings: 'liga' 0;
  }
  .astl-surface .ProseMirror [contenteditable='false'] {
    white-space: normal;
  }
  .astl-surface .ProseMirror [contenteditable='false'] [contenteditable='true'] {
    white-space: pre-wrap;
  }
  .astl-surface img.ProseMirror-separator {
    display: inline !important;
    border: none !important;
    margin: 0 !important;
    inline-size: 0 !important;
    block-size: 0 !important;
  }
  .astl-surface .ProseMirror-gapcursor {
    display: none;
    position: absolute;
    margin: 0;
    pointer-events: none;
  }
  .astl-surface .ProseMirror-gapcursor::after {
    content: '';
    display: block;
    position: absolute;
    inset-block-start: -2px;
    inline-size: 20px;
    border-block-start: var(--astl-outline-width) solid var(--astl-ink);
    animation: astl-gapcursor-blink 1.1s steps(2, start) infinite;
  }
  .astl-surface .ProseMirror-focused .ProseMirror-gapcursor {
    display: block;
  }
  .astl-surface .ProseMirror-hideselection *::selection {
    background: transparent;
  }
  .astl-surface .ProseMirror-hideselection * {
    caret-color: transparent;
  }
  @keyframes astl-gapcursor-blink {
    to {
      visibility: hidden;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .astl-surface .ProseMirror-gapcursor::after {
      animation: none;
    }
  }

  /* Rich text. */
  .astl-surface :is(p, ul, ol, blockquote, h2, h3, h4) {
    margin-block: 0 var(--astl-space-3);
  }
  .astl-surface :is(h2, h3, h4) {
    font-family: var(--astl-font-display);
    line-height: 1.25;
  }
  .astl-surface blockquote {
    margin-inline: 0;
    padding-inline-start: var(--astl-space-3);
    border-inline-start: var(--astl-space-1) solid var(--astl-line);
  }
  .astl-surface code {
    font-family: var(--astl-font-mono);
  }

  /* A page: a head at the top with its number of all, its title field under a label and, from the second page on, a
     button that joins it to the page before. */
  .astl-surface .astl-page {
    padding-block-end: var(--astl-space-2);
  }
  .astl-surface .astl-page + .astl-page {
    margin-block-start: var(--astl-space-5);
    padding-block-start: var(--astl-space-4);
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  /* The number on a line of its own; a join button that does not fit beside the field goes below it, at the end: on a
     phone, on every page alike. */
  .astl-surface .astl-page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-3);
  }
  .astl-surface .astl-page-number {
    flex: 1 0 100%;
    color: var(--astl-ink-muted);
    font-size: var(--astl-editor-kicker-size, var(--astl-size-small));
  }
  .astl-surface .astl-page-field {
    flex: 1 1 16rem;
    display: grid;
    gap: var(--astl-space-1);
    min-inline-size: 0;
  }
  .astl-surface .astl-page-title {
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .astl-surface .astl-page-label {
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-family: var(--astl-font-display);
    font-size: 1.3em;
    font-weight: 700;
  }
  .astl-surface .astl-page-label:focus-visible,
  .astl-surface .astl-page-join:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  .astl-surface .astl-page-join {
    margin-inline-start: auto;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-size-small);
    cursor: pointer;
  }

  /* A component in text (a gap): a chip with an icon, its answer and a badge counting the other answers, a long word
     broken inside it rather than past the column. Without an answer it says so, dashed and with a warning icon: never
     by colour alone. */
  .astl-surface .astl-chip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 0.25em;
    max-inline-size: 100%;
    min-block-size: var(--astl-editor-chip-height, auto);
    padding-inline: 0.35em;
    border: var(--astl-outline-width) solid var(--astl-editor-chip-border, var(--astl-accent));
    border-radius: var(--astl-radius-s);
    background: var(--astl-editor-chip-background, var(--astl-accent-soft));
    color: var(--astl-editor-chip-ink, var(--astl-ink));
    font-weight: 600;
    line-height: 1.3;
    vertical-align: baseline;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  .astl-surface .astl-chip-icon {
    flex: none;
    inline-size: 0.9em;
    block-size: 0.9em;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .astl-surface .astl-chip-answer {
    min-inline-size: 0;
  }
  .astl-surface .astl-chip-more {
    flex: none;
    padding-inline: 0.35em;
    border-radius: var(--astl-radius-pill);
    background: var(--astl-surface);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .astl-surface .astl-chip[data-empty] {
    border-style: dashed;
    border-color: var(--astl-danger);
    background: var(--astl-danger-soft);
    font-style: italic;
    font-weight: 400;
  }
  .astl-surface .astl-chip[data-empty] .astl-chip-icon {
    color: var(--astl-danger);
  }

  /* Blocks: each block on a page is a card. Its head (a widget) is the card's top, then its notes (a widget, when it
     has issues), its nodes the rest, the last one closing it; spacing inside a card is padding, so its sides run
     unbroken. The card with the cursor is accented; one with an error or a warning is dashed in that colour. */
  .astl-surface .astl-card-head {
    --card-line: solid;
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-2);
    margin-block-start: var(--astl-space-3);
    padding-block: var(--astl-space-1) 0;
    padding-inline: var(--astl-editor-card-padding, var(--astl-space-3)) var(--astl-space-1);
    border: var(--astl-outline-width) var(--card-line) var(--astl-line);
    border-block-end: 0;
    border-start-start-radius: var(--astl-editor-card-radius, var(--astl-radius-l));
    border-start-end-radius: var(--astl-editor-card-radius, var(--astl-radius-l));
    background: var(--astl-surface);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-small);
    font-style: normal;
    font-weight: 400;
    line-height: 1.3;
    user-select: none;
  }
  .astl-surface .astl-page-head + .astl-card-head,
  .astl-surface .ProseMirror > .astl-card-head:first-child,
  .astl-surface .astl-page > div > .astl-card-head:first-child {
    margin-block-start: 0;
  }
  .astl-surface .astl-card-title {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    min-block-size: var(--astl-target-min);
    min-inline-size: 0;
    color: var(--astl-ink-muted);
    font-family: var(--astl-font-mono);
    font-size: var(--astl-editor-kicker-size, var(--astl-size-small));
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .astl-surface .astl-card-points {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    color: var(--astl-ink-muted);
  }
  .astl-surface .astl-card-points input {
    box-sizing: border-box;
    inline-size: 3.5rem;
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-inline: var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-size-ui);
    text-align: center;
  }
  .astl-surface .astl-card-actions {
    display: inline-flex;
    margin-inline-start: auto;
  }
  .astl-surface .astl-card-actions button,
  .astl-surface .astl-flag,
  .astl-surface .astl-block-add button,
  .astl-surface .astl-add-block button {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--astl-space-2);
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    margin: 0;
    padding: 0;
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-m);
    background: transparent;
    color: var(--astl-ink);
    font: inherit;
    cursor: pointer;
  }
  .astl-surface .astl-card-actions button:hover,
  .astl-surface .astl-block-add button:hover,
  .astl-surface .astl-add-block button:hover {
    border-color: var(--astl-line);
    background: var(--astl-accent-soft);
  }
  .astl-surface .astl-card-actions button[hidden] {
    display: none;
  }
  .astl-surface .astl-card-actions .astl-card-remove {
    color: var(--astl-danger);
  }
  .astl-surface :is(.astl-card-head, .astl-add-block, .astl-block-add) :focus-visible,
  .astl-surface .astl-flag:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  .astl-surface .astl-icon {
    flex: none;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .astl-surface :is(.astl-card-part, .astl-card-notes) {
    --card-line: solid;
    margin-block: 0;
    padding-block: var(--astl-space-2) 0;
    padding-inline: var(--astl-editor-card-padding, var(--astl-space-3));
    border-inline: var(--astl-outline-width) var(--card-line) var(--astl-line);
    background: var(--astl-surface);
  }
  .astl-surface :is(ul, ol).astl-card-part {
    padding-inline-start: calc(var(--astl-editor-card-padding, var(--astl-space-3)) + 1.5em);
  }
  .astl-surface .astl-card-last {
    padding-block-end: var(--astl-editor-card-padding, var(--astl-space-3));
    border-block-end: var(--astl-outline-width) var(--card-line) var(--astl-line);
    border-end-start-radius: var(--astl-editor-card-radius, var(--astl-radius-l));
    border-end-end-radius: var(--astl-editor-card-radius, var(--astl-radius-l));
  }
  .astl-surface .astl-card-current,
  .astl-surface .astl-card-head:has(+ .astl-card-current) {
    border-color: var(--astl-accent);
  }
  /* A host's ring inside the card with the cursor (0 wide unless set): a band on each side of every part, the head's
     top and the last part's bottom. Then the card's kicker, in the host's colour. */
  .astl-surface :is(.astl-card-current, .astl-card-notes:has(+ .astl-card-current)),
  .astl-surface .astl-card-head:has(+ .astl-card-current, + .astl-card-notes + .astl-card-current) {
    --ring: var(--astl-editor-card-current-ring, 0px);
    --sides: inset var(--ring) 0 var(--astl-accent), inset calc(-1 * var(--ring)) 0 var(--astl-accent);
    box-shadow: var(--sides);
  }
  .astl-surface .astl-card-head:has(+ .astl-card-current, + .astl-card-notes + .astl-card-current) {
    box-shadow: var(--sides), inset 0 var(--ring) var(--astl-accent);
  }
  .astl-surface .astl-card-last.astl-card-current {
    box-shadow: var(--sides), inset 0 calc(-1 * var(--ring)) var(--astl-accent);
  }
  .astl-surface .astl-card-head:has(+ .astl-card-current, + .astl-card-notes + .astl-card-current) .astl-card-title {
    color: var(--astl-editor-card-current-kicker, var(--astl-ink-muted));
  }
  .astl-surface .astl-card-error,
  .astl-surface .astl-card-head:has(+ .astl-card-error) {
    --card-line: dashed;
    border-color: var(--astl-danger);
  }
  .astl-surface .astl-card-warning,
  .astl-surface .astl-card-head:has(+ .astl-card-warning) {
    --card-line: dashed;
    border-color: var(--astl-warning);
  }
  /* The card's issues, as the issues list says them, without the page: an icon, the severity for a screen reader and
     the sentence, in a box dashed in its colour. */
  .astl-surface .astl-card-notes {
    display: grid;
    gap: var(--astl-space-1);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-ui);
    font-style: normal;
    font-weight: 600;
    line-height: 1.4;
  }
  .astl-surface .astl-card-note {
    display: flex;
    align-items: flex-start;
    gap: var(--astl-space-2);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) dashed var(--astl-danger);
    border-radius: var(--astl-radius-m);
    background: var(--astl-danger-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-card-note .astl-icon {
    color: var(--astl-danger);
  }
  .astl-surface .astl-card-note[data-severity='warning'] {
    border-color: var(--astl-warning);
    background: var(--astl-warning-soft);
  }
  .astl-surface .astl-card-note[data-severity='warning'] .astl-icon {
    color: var(--astl-warning);
  }
  .astl-surface .astl-add-block {
    margin-block-start: var(--astl-space-3);
  }
  .astl-surface .astl-add-block button {
    inline-size: 100%;
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) dashed var(--astl-outline);
    border-radius: var(--astl-radius-l);
    font-weight: 600;
  }

  /* A block component (a closed question) in its card: one line per rich child, its picture below. */
  .astl-surface .astl-block {
    min-inline-size: 0;
  }
  .astl-surface .astl-block.astl-atom {
    cursor: pointer;
  }
  .astl-surface .astl-atom-summary {
    color: var(--astl-ink);
  }
  .astl-surface .astl-child {
    padding-block: var(--astl-space-1);
    padding-inline-start: var(--astl-space-5);
  }
  .astl-surface .astl-child::before {
    content: '\\2022';
    display: inline-block;
    inline-size: var(--astl-space-5);
    margin-inline-start: calc(-1 * var(--astl-space-5));
    color: var(--astl-ink-muted);
  }
  /* A child the type allows once (a prompt) reads as the block's heading. */
  .astl-surface .astl-child.astl-single {
    padding-inline-start: 0;
    font-weight: 600;
  }
  .astl-surface .astl-child.astl-single::before {
    content: none;
  }
  /* A child with a flag (an option): its marker, a round toggle, before its text; set, filled with a check and the
     line tinted. */
  .astl-surface .astl-child.astl-flaggable {
    display: flex;
    align-items: center;
    gap: var(--astl-space-2);
    padding-inline: 0 var(--astl-space-2);
    border-radius: var(--astl-radius-m);
    background: var(--astl-editor-option-background, transparent);
    box-shadow: inset 0 0 0 var(--astl-outline-width) var(--astl-editor-option-border, transparent);
  }
  .astl-surface .astl-flaggable + .astl-flaggable {
    margin-block-start: var(--astl-editor-option-gap, 0px);
  }
  .astl-surface .astl-child.astl-flaggable::before {
    content: none;
  }
  .astl-surface .astl-child-text {
    flex: 1 1 auto;
    min-inline-size: 0;
  }
  .astl-surface .astl-flag {
    flex: none;
    border-radius: var(--astl-radius-pill);
  }
  .astl-surface .astl-flag .astl-icon {
    box-sizing: border-box;
    inline-size: 1.5rem;
    block-size: 1.5rem;
    padding: 0.2rem;
    border: calc(2 * var(--astl-outline-width)) solid var(--astl-outline);
    border-radius: var(--astl-radius-pill);
    stroke: transparent;
    stroke-width: 2.6;
  }
  .astl-surface .astl-flag[aria-pressed='true'] .astl-icon {
    border-color: var(--astl-editor-flag, var(--astl-success));
    background: var(--astl-editor-flag, var(--astl-success));
    stroke: var(--astl-on-success);
  }
  .astl-surface .astl-child[data-flagged] {
    background: var(--astl-success-soft);
  }
  .astl-surface .astl-block-add {
    padding-block-start: var(--astl-space-1);
  }
  .astl-surface .astl-block-add button {
    padding-inline: var(--astl-space-2) var(--astl-space-3);
    color: var(--astl-accent);
    font-weight: 600;
  }
  .astl-surface .astl-block-add button:disabled {
    color: var(--astl-ink-muted);
    cursor: not-allowed;
  }
  .astl-surface div.astl-chip {
    display: block;
    inline-size: fit-content;
    margin-block: var(--astl-space-1);
  }

  /* An inline child of a rich block (a word to select): underlined; filled while its flag is set (a correct word). */
  .astl-surface .astl-mark {
    border-block-end: var(--astl-outline-width) dashed var(--astl-ink-muted);
  }
  .astl-surface .astl-mark[data-flagged] {
    border-block-end: var(--astl-outline-width) solid var(--astl-accent);
    background: var(--astl-accent-soft);
  }

  /* The selected atom or block gets the focus ring. */
  .astl-surface .ProseMirror-selectednode {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  @media (forced-colors: active) {
    .astl-surface .astl-card-current,
    .astl-surface .astl-card-head:has(+ .astl-card-current) {
      border-color: Highlight;
    }
    .astl-surface .astl-flag[aria-pressed='true'] .astl-icon {
      border-color: CanvasText;
      background: CanvasText;
      stroke: Canvas;
    }
  }

  .astl-surface .astl-picture {
    display: inline-flex;
    flex-direction: column;
    gap: var(--astl-space-1);
    max-inline-size: 100%;
    vertical-align: middle;
    cursor: pointer;
  }
  .astl-surface .astl-picture img {
    max-inline-size: 100%;
    block-size: auto;
  }
  .astl-surface .astl-picture-alt {
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .astl-surface .astl-picture-edit {
    display: none;
  }
  .astl-surface .astl-picture.ProseMirror-selectednode .astl-picture-edit,
  .astl-surface .astl-figure .astl-picture-edit {
    display: inline-flex;
    align-items: center;
  }
  .astl-surface .astl-picture-edit {
    align-self: flex-start;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-size-small);
    cursor: pointer;
  }
  .astl-surface .astl-figure {
    margin-block: 0 var(--astl-space-3);
    margin-inline: 0;
  }
  .astl-surface .astl-figure .astl-picture {
    display: flex;
  }
  .astl-surface .astl-figure figcaption {
    margin-block: var(--astl-space-1);
    padding-inline-start: var(--astl-space-2);
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    font-size: var(--astl-size-small);
  }
`;

// A block with picture fields shows its picture with the zones and pins numbered on it, in the palette colour of their
// number, as the inspector's picture field draws them; a flag's zones solid, the others dashed. The picture never
// mirrors (coordinates count from its left edge).
const zoneStyles = css`
  .astl-surface .astl-zones {
    display: flex;
    flex-direction: column;
    gap: var(--astl-space-1);
    margin-block-start: var(--astl-space-2);
    max-inline-size: 32rem;
    user-select: none;
  }
  .astl-surface .astl-zones-frame {
    position: relative;
    direction: ltr;
    border: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-canvas);
  }
  .astl-surface .astl-zones-frame img,
  .astl-surface .astl-zones-frame svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
  }
  .astl-surface .astl-zones-frame svg {
    overflow: visible;
  }
  .astl-surface .astl-zone {
    fill: var(--soft);
    fill-opacity: 0.4;
    stroke: var(--line);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .astl-surface .astl-zone-dashed {
    fill-opacity: 0.15;
    stroke-dasharray: 6 4;
  }
  .astl-surface .astl-zone-badge {
    position: absolute;
    inset-inline-start: var(--x);
    inset-block-start: var(--y);
    translate: -50% -50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-inline-size: 1.5rem;
    block-size: 1.5rem;
    padding-inline: var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--line);
    border-radius: 999px;
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-size: var(--astl-size-small);
    font-weight: 700;
  }
  .astl-surface .astl-zone-pin {
    border-width: calc(2 * var(--astl-outline-width));
  }
  @media (forced-colors: active) {
    .astl-surface .astl-zone {
      fill: none;
      stroke: CanvasText;
    }
    .astl-surface .astl-zone-badge {
      border-color: CanvasText;
    }
  }
`;

/** The palette slot of a zone's number: `c1` to `c8`. */
const zonePalette = unsafeCSS(
  Array.from(
    { length: 8 },
    (_, i) =>
      `.astl-surface .astl-zones .c${i + 1}{--line:var(--astl-palette-${i + 1});--soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join(''),
);

const surfaceStyles: CSSResult = css`${baseSurfaceStyles}${zoneStyles}${zonePalette}`;

/** Adopts the surface stylesheet into the document or shadow root holding `node`, once. */
export function adoptSurfaceStyles(node: Node): void {
  const root = node.getRootNode() as Partial<DocumentOrShadowRoot>;
  const sheet = surfaceStyles.styleSheet;
  if (sheet === undefined || root.adoptedStyleSheets === undefined) return;
  if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}
