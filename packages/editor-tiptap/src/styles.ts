/**
 * The built-in surface's stylesheet. Only `surface.ts` imports it, so it loads with TipTap, never in the first load of
 * `<astl-editor>` (whose own shadow styles are in `element.ts`).
 */
import {
  badgeCss,
  boxCss,
  bubbleCss,
  chartCss,
  diagramCss,
  inkCss,
  mathCss,
  nativeSelectCss,
  noteCss,
  PALETTE,
  stepsCss,
  tableCss,
  taskCss,
} from '@astl/tokens';
import { type CSSResult, css, unsafeCSS } from 'lit';

/** Class of the element the built-in surface mounts TipTap in, a light-DOM child of `<astl-editor>`. */
export const SURFACE_CLASS = 'astl-surface';

/** The surface in high contrast: `<astl-editor>` has its theme in `data-theme`. */
const CONTRAST = "astl-editor[data-theme='hc'] .astl-surface";

/** The palette colour of a band of scores (`data-band`): beside its text and on the bar. */
const bandPalette = unsafeCSS(
  PALETTE.map((color, i) => `.astl-surface [data-band='${i + 1}']{--band:var(--astl-${color})}`).join(''),
);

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
  /* A host with a focus cue of its own (the frame with the cursor) may set the sheet's ring to a quieter one. */
  .astl-surface .tiptap:focus-visible {
    outline: var(--astl-editor-sheet-focus-ring, var(--astl-editor-focus-width, 2px) solid var(--astl-focus));
    outline-offset: var(--astl-editor-focus-offset, 1px);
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
  /* A rule's box gives a pointer room to take a line one pixel high; the line is drawn as the player draws it, and
     the author's margins show inside the box. */
  .astl-surface .astl-rule {
    margin-block: 0 var(--astl-space-3);
    padding-block: var(--astl-space-2);
  }
  .astl-surface .astl-rule > hr {
    margin-block: 0;
    border: 0;
    border-block-start: 1px solid;
    color: var(--astl-ink-muted);
  }
  .astl-surface code {
    font-family: var(--astl-font-mono);
  }

  /* A page: a head at the top with its number of all and its buttons: "Add title" (a page has no title until it gets
     one), from the second page on one that joins it to the page before, and one that deletes it. A title shows under
     the head, in its field with "Remove title". The number takes the room, so the buttons sit at the end of its line,
     and wrap under it when it does not fit: on a phone, on every page alike. */
  .astl-surface :is(.astl-page, .astl-reference) {
    padding-block-end: var(--astl-space-2);
    /* One picked in a host's list stops under a toolbar that stays in view, as the caret does (surface.ts). */
    scroll-margin-block-start: calc(var(--covered, 0px) + 5px);
  }
  /* A reference sheet, after the pages or after the content of a document without them: a head as a page's, under the
     same line. */
  .astl-surface .astl-page + .astl-page,
  .astl-surface .astl-reference {
    margin-block-start: var(--astl-space-5);
    padding-block-start: var(--astl-space-4);
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  /* The headings of a sheet are parts of what its title names, no larger than it: the player's sizes. */
  .astl-surface .astl-reference :where(h2) {
    font-size: 1.0625em;
  }
  .astl-surface .astl-reference :where(h3, h4) {
    font-size: 1em;
  }
  /* A page head: its number, then its buttons at the end; in a narrow column a button that wraps stays at the end, under
     the others, not under the number. */
  .astl-surface .astl-page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-3);
  }
  .astl-surface .astl-page-number {
    flex: 1 1 auto;
    color: var(--astl-ink-muted);
    font-family: var(--astl-editor-page-number-font-family, var(--astl-font-body));
    font-size: var(--astl-editor-page-number-size, var(--astl-editor-kicker-size, var(--astl-size-small)));
    letter-spacing: var(--astl-editor-page-number-letter-spacing, normal);
    text-transform: var(--astl-editor-page-number-text-transform, none);
  }
  /* The title and "Remove title" share a row while the title keeps 6rem; narrower (a phone with larger text) the button
     goes under the title, its words wrapping only where it is wider than the row alone. */
  .astl-surface .astl-page-field {
    flex: 1 0 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2);
    min-inline-size: 0;
  }
  .astl-surface .astl-page-field[hidden] {
    display: none;
  }
  .astl-surface .astl-page-label {
    box-sizing: border-box;
    flex: 1 1 6rem;
    min-inline-size: 0;
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-family: var(--astl-editor-page-title-font-family, var(--astl-font-display));
    font-size: var(--astl-editor-page-title-size, 1.3em);
    font-weight: var(--astl-editor-page-title-weight, 700);
  }
  .astl-surface .astl-page-label:focus-visible,
  .astl-surface
    :is(
      .astl-page-join,
      .astl-page-delete,
      .astl-page-add-title,
      .astl-page-remove-title,
      .astl-page-check,
      .astl-help-remove,
      .astl-help-free
    ):focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  /* The surface's authoring controls (the page heads' buttons, a page box's, the blocks' "Add option", a frame's
     position line, a picture's buttons) are compact, so that the exercise looks as students see it, and each is
     recognisable as a button at rest: a text button has a hairline in the outline colour (3:1 at least), an add action
     a plus and the accent colour, an icon alone (a page box's cross) only its icon. A host sizes them with
     --astl-editor-control-size (their height, 1.75rem), --astl-editor-control-font-size (0.8125rem) and
     --astl-editor-control-icon-size (0.875rem); a target stays at least 24px (WCAG 2.5.8). */
  .astl-surface
    :is(
      .astl-page-join,
      .astl-page-delete,
      .astl-page-add-title,
      .astl-page-remove-title,
      .astl-page-check,
      .astl-help-remove,
      .astl-help-free,
      .astl-check-make,
      .astl-picture-button
    ) {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    min-inline-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 1px solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink-muted);
    font: inherit;
    font-family: var(--astl-font-body);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
  }
  .astl-surface .astl-help-remove {
    border-color: transparent;
  }
  .astl-surface .astl-page-add-title {
    padding-inline-start: var(--astl-space-1);
    border-color: transparent;
    color: var(--astl-accent);
  }
  .astl-surface
    :is(
      .astl-page-join,
      .astl-page-delete,
      .astl-page-add-title,
      .astl-page-remove-title,
      .astl-page-check,
      .astl-help-remove,
      .astl-help-free,
      .astl-check-make,
      .astl-picture-button
    ):hover {
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .astl-surface :is(.astl-help-remove, .astl-block-add button, .astl-page-add-title) .astl-icon {
    inline-size: var(--astl-editor-control-icon-size, 0.875rem);
    block-size: var(--astl-editor-control-icon-size, 0.875rem);
  }
  .astl-surface
    :is(
      .astl-page-join,
      .astl-page-delete,
      .astl-page-add-title,
      .astl-page-remove-title,
      .astl-help-free,
      .astl-picture-button
    )[hidden] {
    display: none;
  }
  /* "Check this page" pressed: filled, with a tick beside its words, so the state shows without colour alone. */
  .astl-surface .astl-page-check[aria-pressed='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-page-check[aria-pressed='true']::before {
    content: '✓ ' / '';
  }
  /* "Paper": its word, then a compact list as wide as what it shows, as the help head's (the editor's chevron). */
  .astl-surface .astl-page-paper {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    color: var(--astl-ink-muted);
    font-family: var(--astl-font-body);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 600;
  }
  .astl-surface .astl-page-paper select {
    box-sizing: border-box;
    field-sizing: content;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 1px solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-weight: 400;
    cursor: pointer;
  }
  .astl-surface .astl-page-paper select:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  ${unsafeCSS(nativeSelectCss('.astl-surface .astl-page-paper select'))}
  /* Beside the title the button keeps its words whole (it broke "Remove" at 320 px): the title gives way instead. */
  .astl-surface .astl-page-remove-title {
    flex: none;
    max-inline-size: 100%;
    white-space: normal;
  }

  /* A component in text (a gap): a chip with an icon, its answer and a badge counting the other answers, a long word
     broken inside it rather than past the column; in a table's cell between whole words only, as the fields there
     (the table scrolls instead). Without an answer it says so, dashed and with a warning icon: never by colour alone. */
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
    overflow-wrap: var(--astl-inline-wrap, anywhere);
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

  /* A Check element (astl-check): the compact button it puts in the player, the accent's outline, then a tag saying how
     many questions it checks; without any, the tag says so, dashed in the warning colour: never by colour alone. While
     it is selected, the questions it checks have a dashed accent outline (astl-check-target), apart from the solid
     focus ring. */
  .astl-surface .astl-check {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2);
    inline-size: fit-content;
    max-inline-size: 100%;
    margin-block: var(--astl-space-2);
    border-radius: var(--astl-radius-s);
    font-family: var(--astl-font-body);
    cursor: pointer;
  }
  .astl-surface .astl-check-button {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    max-inline-size: 100%;
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-accent);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 600;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .astl-surface .astl-check-button .astl-icon {
    flex: none;
    inline-size: var(--astl-editor-control-icon-size, 0.875rem);
    block-size: var(--astl-editor-control-icon-size, 0.875rem);
    fill: none;
    stroke: var(--astl-accent);
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .astl-surface .astl-check-tag {
    padding-inline: 0.5em;
    border: 1px solid transparent;
    border-radius: var(--astl-radius-pill);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
    font-size: var(--astl-size-small);
    font-weight: 600;
    line-height: 1.4;
  }
  .astl-surface .astl-check-tag:empty {
    display: none;
  }
  .astl-surface .astl-check[data-empty] .astl-check-tag {
    border-style: dashed;
    border-color: var(--astl-warning);
    background: var(--astl-warning-soft);
  }
  .astl-surface .astl-check-target {
    outline: var(--astl-editor-focus-width, 2px) dashed var(--astl-accent);
    outline-offset: 2px;
  }
  /* A chip sits in running text: its outline hugs it, never over the words beside it. */
  .astl-surface .astl-chip.astl-check-target {
    outline-offset: 0;
  }
  /* An automatic Check is the player's, not the exercise's: in a dashed box, its button dashed and muted, with "Make it
     a button" after its tag. */
  .astl-surface .astl-check-auto {
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-2);
    border: 1px dashed var(--astl-outline);
    cursor: default;
  }
  .astl-surface .astl-check-auto .astl-check-button {
    border-style: dashed;
    border-color: var(--astl-outline);
    color: var(--astl-ink-muted);
  }
  .astl-surface .astl-check-make:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  @media (forced-colors: active) {
    .astl-surface .astl-check-target {
      outline-color: Highlight;
    }
    .astl-surface .astl-check-button .astl-icon {
      stroke: CanvasText;
    }
  }

  /* The page is one flowing text; a block component on it is framed, with a label tab at the frame's top start (its
     type's icon, its label, a summary). The tab sits on the frame's top border, covering it. The frame with the cursor
     is the accent, its tab filled; one with an error or a warning is dashed in that colour and says its issues under
     the tab, inside the frame. A host draws two states with the hooks: the rest (border width, tab background, ink and
     border) and the cursor's (border width; the tab stays the accent). */
  .astl-surface .astl-frame-tab {
    --frame: var(--astl-line);
    --frame-width: var(--astl-editor-frame-border-width, var(--astl-outline-width));
    position: relative;
    z-index: 1;
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.2em var(--astl-space-1);
    inline-size: fit-content;
    max-inline-size: 100%;
    margin-block: var(--astl-space-4) calc(-1 * var(--frame-width));
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-2) var(--astl-space-3);
    border: var(--frame-width) var(--frame-line, solid) var(--astl-editor-frame-tab-border, var(--frame));
    border-block-end: 0;
    border-start-start-radius: var(--astl-radius-s);
    border-start-end-radius: var(--astl-radius-s);
    background: var(--astl-editor-frame-tab-background, var(--astl-surface));
    color: var(--astl-editor-frame-tab-ink, var(--astl-ink-muted));
    font-family: var(--astl-font-body);
    font-size: var(--astl-editor-kicker-size, var(--astl-size-small));
    font-style: normal;
    font-weight: 400;
    line-height: 1.3;
    user-select: none;
  }
  .astl-surface .astl-page-head + .astl-frame-head > .astl-frame-tab,
  .astl-surface .ProseMirror > .astl-frame-head:first-child > .astl-frame-tab,
  .astl-surface :is(.astl-page, .astl-reference) > div > .astl-frame-head:first-child > .astl-frame-tab {
    margin-block-start: 0;
  }
  .astl-surface .astl-frame-type {
    color: var(--astl-editor-frame-tab-ink, var(--astl-ink));
    font-weight: 700;
  }
  .astl-surface .astl-frame-meta::before {
    content: '\\00b7' / '';
    margin-inline-end: var(--astl-space-1);
  }
  .astl-surface :is(.astl-frame, .astl-frame-notes) {
    --frame: var(--astl-line);
    --frame-line: solid;
    --frame-width: var(--astl-editor-frame-border-width, var(--astl-outline-width));
    box-sizing: border-box;
    margin-block: 0;
    padding: var(--frame-pad, var(--astl-editor-frame-padding, var(--astl-space-3)));
    border: var(--frame-width) var(--frame-line) var(--frame);
    border-radius: var(--astl-editor-frame-radius, var(--astl-radius-m));
    border-start-start-radius: 0;
  }
  .astl-surface .astl-frame {
    margin-block-end: var(--astl-space-3);
  }
  .astl-surface .astl-frame-notes {
    display: grid;
    gap: var(--astl-space-1);
    padding-block-end: 0;
    border-block-end: 0;
    border-end-start-radius: 0;
    border-end-end-radius: 0;
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-ui);
    font-style: normal;
    font-weight: 600;
    line-height: 1.4;
  }
  .astl-surface .astl-frame-notes + .astl-frame {
    border-block-start: 0;
    border-start-end-radius: 0;
  }
  /* The frame with the cursor, its notes and its tab. A wider border takes from the padding, so the frame keeps its size
     when the cursor moves in and the text under it does not jump. */
  .astl-surface .astl-frame-current {
    --frame: var(--astl-accent);
    --frame-width: var(
      --astl-editor-frame-current-border-width,
      var(--astl-editor-frame-border-width, var(--astl-outline-width))
    );
    --frame-pad: max(
      0px,
      calc(
        var(--astl-editor-frame-padding, var(--astl-space-3)) +
          var(--astl-editor-frame-border-width, var(--astl-outline-width)) - var(--frame-width)
      )
    );
  }
  .astl-surface .astl-frame.astl-frame-current {
    box-shadow: inset 0 0 0 var(--astl-editor-frame-current-ring, 0px) var(--astl-accent);
  }
  .astl-surface .astl-frame-tab.astl-frame-current {
    border-color: var(--frame);
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  .astl-surface .astl-frame-tab.astl-frame-current .astl-frame-type {
    color: inherit;
  }
  .astl-surface :is(.astl-frame, .astl-frame-notes, .astl-frame-tab).astl-frame-error {
    --frame: var(--astl-danger);
    --frame-line: dashed;
  }
  .astl-surface :is(.astl-frame, .astl-frame-notes, .astl-frame-tab).astl-frame-warning {
    --frame: var(--astl-warning);
    --frame-line: dashed;
  }
  /* A tab with issues keeps its dashed issue colour, whatever border a host gives the others. */
  .astl-surface .astl-frame-tab:is(.astl-frame-error, .astl-frame-warning) {
    border-color: var(--frame);
  }
  .astl-surface .astl-frame-note {
    display: flex;
    align-items: flex-start;
    gap: var(--astl-space-2);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border-radius: var(--astl-radius-s);
    background: var(--astl-danger-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-frame-note .astl-icon {
    color: var(--astl-danger);
  }
  .astl-surface .astl-frame-note[data-severity='warning'] {
    background: var(--astl-warning-soft);
  }
  .astl-surface .astl-frame-note[data-severity='warning'] .astl-icon {
    color: var(--astl-warning);
  }
  .astl-surface .astl-flag {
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
  .astl-surface .astl-block-add button:hover:not(:disabled) {
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-block-add :focus-visible,
  .astl-surface .astl-flag:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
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
  .astl-surface .astl-frame-tab .astl-icon {
    inline-size: 1rem;
    block-size: 1rem;
  }
  .astl-surface .astl-icon circle {
    fill: currentColor;
    stroke: none;
  }

  /* A block component (a closed question) in its frame: one line per rich child, its picture below. */
  .astl-surface .astl-block {
    position: relative;
    min-inline-size: 0;
  }
  .astl-surface .astl-block > .astl-picture-handle {
    display: none;
  }
  .astl-surface .astl-block:is(.astl-frame-current, .ProseMirror-selectednode) > .astl-picture-handle {
    --half: var(--frame-pad, var(--astl-editor-frame-padding, var(--astl-space-3)));
    display: block;
    inset-block-start: 50%;
    inset-inline: auto calc(-1 * var(--half));
    inline-size: calc(2 * var(--half));
    margin-block-start: calc(var(--astl-target-min) / -2);
    translate: none;
    cursor: ew-resize;
  }
  .astl-surface
    .astl-block[data-astl-position='end']:is(.astl-frame-current, .ProseMirror-selectednode)
    > .astl-picture-handle {
    inset-inline: calc(-1 * var(--half)) auto;
  }
  .astl-surface .astl-frame-head {
    display: flex;
    flex-wrap: wrap-reverse;
    align-items: flex-start;
    gap: var(--astl-space-2);
  }
  .astl-surface .astl-frame-line {
    position: relative;
    z-index: 1;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    visibility: hidden;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    margin-block: 0 var(--astl-space-1);
    margin-inline-start: auto;
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 1px solid transparent;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink-muted);
    font: inherit;
    font-family: var(--astl-font-body);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-style: normal;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
  }
  .astl-surface .astl-frame-head-current > .astl-frame-line {
    visibility: visible;
  }
  /* As a button it opens the component's style form: outlined, with the selects' chevron. */
  .astl-surface button.astl-frame-line {
    border-color: var(--astl-outline);
    cursor: pointer;
  }
  ${unsafeCSS(nativeSelectCss('.astl-surface button.astl-frame-line'))}
  .astl-surface button.astl-frame-line:hover {
    background-color: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-frame-line:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  .astl-surface :is(.astl-block.astl-atom, .astl-frame-tab, .astl-block-summary) {
    cursor: pointer;
  }
  .astl-surface .astl-atom-summary {
    color: var(--astl-ink);
  }
  /* Help for students on the page: a compact labelled box at its place, never wider than the page. A graded block
     component's own help is kept, not drawn: its frame's tags say what it has, the card edits it. */
  .astl-surface .astl-block[data-astl-graded] .astl-help-box {
    display: none;
  }
  .astl-surface .astl-help-box {
    box-sizing: border-box;
    max-inline-size: 100%;
    margin-block: var(--astl-space-2);
    padding-block: 0 var(--astl-space-1);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) dashed var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface-raised);
  }
  .astl-surface .astl-help-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2);
    color: var(--astl-ink-muted);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-small);
    font-style: normal;
    font-weight: 600;
  }
  .astl-surface .astl-help-head select {
    box-sizing: border-box;
    max-inline-size: 100%;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 1px solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 400;
    cursor: pointer;
  }
  .astl-surface .astl-help-head select:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  ${unsafeCSS(nativeSelectCss('.astl-surface .astl-help-head select'))}
  /* "Remove" closes the head: a cross, a page button's look. */
  .astl-surface .astl-help-remove {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-inline-start: auto;
    padding-inline: 0;
    font-weight: 400;
  }
  /* A page's hint with a cost (an older source): what it costs, and "Make it free". */
  .astl-surface .astl-help-notice {
    flex: 1 1 12rem;
    font-weight: 400;
  }
  .astl-surface .astl-help-free {
    font-weight: 400;
  }
  .astl-surface :is(.astl-help-notice, .astl-help-head select)[hidden] {
    display: none;
  }
  .astl-surface .astl-help-content > :first-child {
    margin-block-start: 0;
  }
  .astl-surface .astl-help-content > :last-child {
    margin-block-end: 0;
  }
  /* An empty box's line says what to write there. */
  .astl-surface .astl-help-content > .astl-help-empty::before {
    content: attr(data-placeholder);
    float: inline-start;
    block-size: 0;
    color: var(--astl-ink-muted);
    pointer-events: none;
  }
  /* Advice by score: the bar of its bands from 0 to 100% with a mark where each begins, then each band beside a stripe
     in its colour, its line of numbers, its text. A score in no band leaves the bar empty there. */
  .astl-surface .astl-band {
    margin-block: var(--astl-space-2);
    padding-inline-start: var(--astl-space-2);
    border-inline-start: 0.375rem solid var(--band);
  }
  ${bandPalette}
  .astl-surface .astl-bands-scale {
    margin-block-start: var(--astl-space-1);
    color: var(--astl-ink-muted);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-small);
    font-style: normal;
    font-weight: 400;
  }
  .astl-surface .astl-bands-bar {
    position: relative;
    overflow: hidden;
    block-size: 0.875rem;
    border: 1px solid var(--astl-outline);
    border-radius: var(--astl-radius-pill);
    background: var(--astl-surface);
  }
  .astl-surface .astl-bands-bar > span {
    position: absolute;
    inset-block: 0;
    background: var(--band);
    forced-color-adjust: none;
  }
  .astl-surface .astl-bands-bar > span + span {
    border-inline-start: 2px solid var(--astl-surface);
  }
  .astl-surface .astl-bands-marks {
    position: relative;
    block-size: 1.5em;
  }
  /* A mark, as wide as nothing, stands at its percentage with its words centred; the first and last stay on the bar. */
  .astl-surface .astl-bands-marks > span {
    position: absolute;
    display: flex;
    justify-content: center;
    white-space: nowrap;
  }
  .astl-surface .astl-bands-marks > span:first-child {
    justify-content: flex-start;
  }
  .astl-surface .astl-bands-marks > span:last-child {
    justify-content: flex-end;
  }
  @container (max-inline-size: 34rem) {
    .astl-surface .astl-bands-marks > [data-near] {
      display: none;
    }
  }
  .astl-surface .astl-band label {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    font-weight: 400;
  }
  .astl-surface .astl-band input {
    box-sizing: border-box;
    inline-size: 4.5em;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    margin: 0;
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 1px solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
  }
  .astl-surface .astl-band input:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  /* The only band goes with its box. */
  .astl-surface .astl-band[data-only] .astl-help-remove {
    display: none;
  }
  .astl-surface .astl-bands-notes {
    display: grid;
    gap: var(--astl-space-1);
    margin-block: var(--astl-space-2) var(--astl-space-1);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-small);
    font-style: normal;
    line-height: 1.4;
  }
  .astl-surface .astl-bands-notes:empty {
    display: none;
  }
  /* A frame's tags: the help for students its component has, small pills in its tab. Each is a 24px target that keeps
     the tab as high as its line; its focus ring hugs the pill, so it stays off the tab's line above when the tab wraps. */
  .astl-surface .astl-frame-help {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-block-size: 24px;
    min-inline-size: 24px;
    margin-block: calc((1.3em - 24px) / 2);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
  }
  .astl-surface .astl-frame-help > span {
    padding-inline: 0.45em;
    border: 1px solid currentColor;
    border-radius: var(--astl-radius-pill);
    line-height: 1.3;
    white-space: nowrap;
  }
  .astl-surface button.astl-frame-help {
    cursor: pointer;
  }
  .astl-surface button.astl-frame-help:hover > span {
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .astl-surface .astl-frame-help:focus-visible {
    outline: none;
  }
  .astl-surface .astl-frame-help:focus-visible > span {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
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
  /* What only a question's attributes say (the numbers of a calculation), under its text. */
  .astl-surface .astl-block-summary {
    padding-block-start: var(--astl-space-1);
    color: var(--astl-ink-muted);
    font-variant-numeric: lining-nums tabular-nums;
  }
  /* "Add option" and "Add prompt" side by side; a hidden one (the block has its prompt) takes no room, nor does a row
     with nothing to add. */
  .astl-surface .astl-block-add {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-1);
    padding-block-start: var(--astl-space-1);
  }
  .astl-surface .astl-block-add button[hidden],
  .astl-surface .astl-block-add:not(:has(button:not([hidden]))) {
    display: none;
  }
  /* A small text button under the last child, as the page heads' are. Its words wrap only where it is wider than its
     row alone (larger text on a phone), not to run past the frame. */
  .astl-surface .astl-block-add button {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    min-inline-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    margin: 0;
    padding-block: 0;
    padding-inline: var(--astl-space-1) var(--astl-space-2);
    border: 1px solid transparent;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-accent);
    font: inherit;
    font-family: var(--astl-font-body);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 600;
    line-height: 1.2;
    text-align: start;
    cursor: pointer;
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

  /* The selected atom or block gets the focus ring. A chip sits in running text, where a ring around it covers the
     words beside it: its ring is inside it, and it is filled (its border is the accent already). An empty chip keeps
     its colours: the solid ring stands out on its dashed one. */
  .astl-surface .ProseMirror-selectednode {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
  }
  .astl-surface .astl-chip.ProseMirror-selectednode {
    outline-offset: calc(-1 * var(--astl-editor-focus-width, 2px));
  }
  .astl-surface .astl-chip.ProseMirror-selectednode:not([data-empty]) {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  @media (forced-colors: active) {
    .astl-surface .astl-chip.ProseMirror-selectednode:not([data-empty]) {
      background: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }
    .astl-surface .astl-frame-current {
      --frame: Highlight;
    }
    .astl-surface .astl-frame-tab.astl-frame-current {
      background: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }
    .astl-surface .astl-flag[aria-pressed='true'] .astl-icon {
      border-color: CanvasText;
      background: CanvasText;
      stroke: Canvas;
    }
  }

  .astl-surface .astl-picture {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    max-inline-size: 100%;
    vertical-align: middle;
    cursor: pointer;
  }
  .astl-surface .astl-picture img {
    max-inline-size: 100%;
    block-size: auto;
  }
  .astl-surface .astl-picture-alt {
    display: block;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .astl-surface .astl-picture[style*='width'] :is(img, astl-figure, astl-music),
  .astl-surface .astl-figure[style*='width'] .astl-picture :is(img, astl-figure, astl-music) {
    --astl-picture-width: 100%;
    inline-size: 100%;
  }
  .astl-surface .astl-picture[data-astl-position='center'],
  .astl-surface .astl-picture[data-astl-position='full'] {
    inline-size: fit-content;
  }
  .astl-surface .astl-picture[style*='display'] :is(img, astl-figure, astl-music) {
    display: block;
  }
  .astl-surface .astl-figure > .astl-picture {
    inline-size: auto;
  }
  .astl-surface .astl-picture-handle {
    position: absolute;
    z-index: 1;
    inset-block-start: 0;
    inset-inline-end: 0;
    display: none;
    inline-size: var(--astl-target-min);
    block-size: var(--astl-target-min);
    translate: 25% -25%;
    cursor: nesw-resize;
    touch-action: none;
  }
  .astl-surface .astl-picture.ProseMirror-selectednode > .astl-picture-handle,
  .astl-surface .astl-figure-current .astl-picture-handle,
  .astl-surface .astl-figure.ProseMirror-selectednode .astl-picture-handle {
    display: block;
  }
  /* Music in a line of text stands on that line, as the player has it, and has the size of its letters. */
  .astl-surface .astl-picture:has(> astl-music[kind='inline']) {
    vertical-align: baseline;
  }
  .astl-surface .astl-picture:has(> astl-music[kind='inline']) .astl-picture-handle {
    display: none;
  }
  .astl-surface .astl-picture-handle::after {
    content: '';
    position: absolute;
    inset: 0;
    margin: auto;
    inline-size: var(--astl-space-3);
    block-size: var(--astl-space-3);
    border: var(--astl-focus-width) solid var(--astl-surface);
    border-radius: 50%;
    background: var(--astl-accent);
    box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-accent);
  }
  .astl-surface .astl-picture[data-astl-position='end'] > .astl-picture-handle {
    inset-inline: 0 auto;
    translate: -25% -25%;
    cursor: nwse-resize;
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
  .astl-surface .astl-figure figcaption[data-empty]::before {
    content: attr(data-placeholder);
    float: inline-start;
    block-size: 0;
    color: var(--astl-ink-muted);
    pointer-events: none;
  }
`;

// The bar of the picture at the cursor (pictures.ts) is beside the text box, so it takes no room in the text, no table
// or frame cuts it and no style of the author's reaches it. It stands over the picture, from its start, else to its end
// or in the middle of the sheet: what comes after the picture stays free to click, and authors go down the page. Where
// the sheet starts it goes under the picture (a figure's, under its caption), past the end of a short sheet when it
// must. It is there while the text has the focus: from a form beside the page, a click on the text under it is one on
// the text. The surface is what it is placed in, so an anchor of another editor on the page is never its own.
const pictureBarStyles: CSSResult = css`
  @position-try --astl-picture-past-end {
    position-area: block-end span-inline-end;
    margin-block-end: -4rem;
  }
  .astl-surface {
    position: relative;
  }
  .astl-surface :is(.astl-picture, .astl-figure).ProseMirror-selectednode,
  .astl-surface .astl-figure-current {
    anchor-name: --astl-picture;
  }
  .astl-surface .astl-picture-tools {
    position: absolute;
    position-anchor: --astl-picture;
    position-area: block-start span-inline-end;
    position-try-fallbacks:
      flip-inline, block-start span-all, flip-block, flip-block flip-inline, --astl-picture-past-end;
    z-index: 1;
    display: none;
    align-items: center;
    gap: var(--astl-space-1);
    margin-block: var(--astl-space-2);
    padding: var(--astl-space-1);
    border: 1px solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    box-shadow: 0 0.25rem 0.75rem rgb(0 0 0 / 0.2);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    white-space: nowrap;
  }
  .astl-surface > .ProseMirror-focused ~ .astl-picture-tools:not([hidden]) {
    display: flex;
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
  .astl-surface .astl-zones[hidden] {
    display: none;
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

// A word in a colour (`paletteDecorations`) takes that colour, and the line that names the colour a dot of it for its
// bullet.
const wordStyles = css`
  .astl-surface .astl-mark:has([data-astl-palette]) {
    border-block-end: 0;
    background: none;
  }
  .astl-surface .astl-mark [data-astl-palette] {
    border-block-end: calc(2 * var(--astl-outline-width)) solid var(--line);
    background: var(--soft);
  }
  .astl-surface .astl-child[data-astl-palette]::before {
    content: '';
    inline-size: 0.75em;
    block-size: 0.75em;
    margin-inline: calc(-1 * var(--astl-space-5)) calc(var(--astl-space-5) - 0.75em);
    border-radius: var(--astl-radius-pill);
    background: var(--line);
    forced-color-adjust: none;
  }
`;

/** The palette slot of a zone's number: `c1` to `c8`; of a word and the line that names its colour. */
const zonePalette = unsafeCSS(
  Array.from(
    { length: 8 },
    (_, i) =>
      `.astl-surface :is(.astl-zones .c${i + 1},[data-astl-palette='${i + 1}']){--line:var(--astl-palette-${i + 1});--soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join(''),
);

// Authors' styles and layouts, as the player draws them: floats stay in their page (its content, not its head, which
// stays a row of its own), no style makes the surface scroll sideways, and columns wrap by themselves. A column's edge
// is the surface's own: the student sees none.
const layoutStyles = css`
  .astl-surface .ProseMirror,
  .astl-surface :is(.astl-page, .astl-reference) > div:not(.astl-page-head) {
    display: flow-root;
  }
  .astl-surface .ProseMirror [style] {
    box-sizing: border-box;
    max-inline-size: 100%;
  }
  .astl-surface {
    container-type: inline-size;
  }
  /* Under the player's 30rem: a page beside a host's card is about 28rem wide and must show the place the author chose. */
  @container (max-inline-size: 24rem) {
    .astl-surface .ProseMirror [style*='float'] {
      float: none !important;
      inline-size: auto !important;
    }
    .astl-surface .ProseMirror [style*='margin']:not([style*='auto']) {
      margin-inline: 0 !important;
    }
  }
  .astl-surface astl-columns {
    display: flex;
    flex-wrap: wrap;
    clear: both;
    gap: var(--astl-space-4);
    margin-block-end: var(--astl-space-4);
  }
  .astl-surface astl-columns > astl-column {
    box-sizing: border-box;
    flex: 1 1 0;
    min-inline-size: min(10rem, 100%);
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) dashed var(--astl-line);
    border-radius: var(--astl-radius-s);
  }
  .astl-surface astl-columns > astl-column:has(.astl-frame) {
    min-inline-size: min(var(--astl-editor-column-with-component, 20rem), 100%);
  }
  /* The layout with the cursor: its columns' edges solid, in the accent colour, as wide as before, so nothing on the page
     moves when the cursor comes in. A host's line to the layout meets the last column's edge. */
  .astl-surface astl-columns.astl-layout-current > astl-column {
    border-style: solid;
    border-color: var(--astl-accent);
  }
  @media (forced-colors: active) {
    .astl-surface astl-columns.astl-layout-current > astl-column {
      border-color: Highlight;
    }
  }
`;

// A list item's text is in a paragraph (StarterKit's list item): as the player draws it, the first paragraph runs on
// the marker's line, also with the marker inside (an author's `list-style-position`), and paragraphs add no space
// between items.
const listStyles = css`
  .astl-surface li > p {
    margin-block: 0;
  }
  .astl-surface li > p:first-child {
    display: inline;
  }
`;

/**
 * Badges as the player draws them, each in a box with room around it. A badge sits in running text, where a ring
 * around it would cover the words beside it, and its own colours may be the focus colour: selected, the ring goes
 * inside the box, in that room, around the badge of any shape and fill. The room above and below takes no line height.
 */
const badgeStyles: CSSResult = css`
  .astl-surface .astl-badge-box {
    display: inline-flex;
    vertical-align: baseline;
    padding: 3px;
    margin-block: -3px;
    border-radius: var(--astl-radius-s);
  }
  .astl-surface .astl-badge-box.ProseMirror-selectednode {
    outline-offset: calc(-1 * var(--astl-editor-focus-width, 2px));
  }
  ${unsafeCSS(badgeCss('.astl-surface astl-badge'))}
  ${unsafeCSS(inkCss('.astl-surface', CONTRAST, true))}
`;

/**
 * Formulas as the player draws them (`mathCss`), each an atom in a box where the selection ring goes, inside it, as a
 * badge's. A LaTeX formula shows its LaTeX while the converter loads, and where it does not convert, in the muted ink
 * with a wavy line under it then (the issues list says why).
 */
const formulaStyles: CSSResult = css`
  .astl-surface .astl-formula-box {
    display: inline-block;
    padding: 3px;
    margin-block: -3px;
    border-radius: var(--astl-radius-s);
  }
  .astl-surface .astl-formula-box.ProseMirror-selectednode {
    outline-offset: calc(-1 * var(--astl-editor-focus-width, 2px));
  }
  .astl-surface .astl-formula-box > code {
    font-family: var(--astl-font-mono);
    font-size: 0.875em;
    color: var(--astl-ink-muted);
  }
  .astl-surface .astl-formula-box[data-tex='invalid'] > code {
    text-decoration: underline wavy var(--astl-danger);
    text-underline-offset: 0.2em;
  }
  ${unsafeCSS(mathCss('.astl-surface'))}
`;

/**
 * Frames as the player draws them (`boxCss`), but for the tag, which stays a line of its own under the title, where it
 * is written, and a sticky note, which stands straight. The frame with the cursor has a dashed line in the accent colour
 * around it and the title it raises (`--astl-box-rise`), outside it, so nothing on the page moves (a sketch's side
 * strokes give way to it); an empty title or tag shows what to write there, in its own colour, a little lighter.
 */
const frameStyles: CSSResult = css`
  ${unsafeCSS(boxCss('.astl-surface', CONTRAST))}
  .astl-surface astl-box {
    position: relative;
  }
  .astl-surface astl-box.astl-box-current::after {
    content: '';
    position: absolute;
    z-index: auto;
    inset: calc(-4px - var(--astl-box-rise, 0px)) -4px -4px;
    border: var(--astl-outline-width) dashed var(--astl-accent);
    border-radius: calc(var(--astl-radius-l) + 4px);
    rotate: none;
    pointer-events: none;
  }
  .astl-surface :is(astl-box, astl-steps, astl-task) .astl-box-empty::before {
    content: attr(data-placeholder);
    float: inline-start;
    block-size: 0;
    opacity: 0.7;
    font-weight: 400;
    text-transform: none;
    letter-spacing: normal;
    pointer-events: none;
  }
  @media (forced-colors: active) {
    .astl-surface astl-box.astl-box-current::after {
      border-color: Highlight;
    }
  }
`;

/**
 * Tasks as the player draws them (`taskCss`): the number and the stars in the gutter (the task's view draws them), the
 * sub-tasks' letters and levels; the instruction on a line of its own, the tags after it as chips, where they are
 * written. The task with the cursor has a dashed line in the accent colour around it, as a frame has.
 */
const taskStyles: CSSResult = css`
  ${unsafeCSS(taskCss('.astl-surface', CONTRAST, '(max-inline-size: 24rem)'))}
  .astl-surface astl-task > .astl-task-body > astl-instruction {
    display: block;
    margin-block-end: var(--astl-space-2);
  }
  .astl-surface astl-task > .astl-task-body > astl-tag {
    margin-block-end: var(--astl-space-2);
    margin-inline-end: var(--astl-space-1);
  }
  .astl-surface astl-task > .astl-task-body > :last-child {
    margin-block-end: 0;
  }
  .astl-surface astl-task.astl-task-current::after {
    content: '';
    position: absolute;
    inset: -4px;
    border: var(--astl-outline-width) dashed var(--astl-accent);
    border-radius: var(--astl-radius-l);
    pointer-events: none;
  }
  @media (forced-colors: active) {
    .astl-surface astl-task.astl-task-current::after {
      border-color: Highlight;
    }
  }
`;

/**
 * Steps as the player draws them (`stepsCss`). The step with the cursor, which the commands act on, has a dashed line in
 * the accent colour around it, outside it, so nothing on the page moves; so has what to get ready. The words an empty
 * title shows stay after its number in a strip. A round picture has no handle, as its size is the steps', and what is
 * drawn for the selected one goes with it: a figure around it has no box.
 */
const stepsStyles: CSSResult = css`
  ${unsafeCSS(stepsCss('.astl-surface', CONTRAST))}
  .astl-surface astl-steps .astl-step-current {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: 3px;
    border-radius: var(--astl-radius-m);
  }
  .astl-surface astl-steps .astl-box-empty {
    display: inline-block;
  }
  .astl-surface astl-steps[variant='pictures'] .astl-step-picture .astl-picture {
    inline-size: auto !important;
    margin: 0 !important;
    float: none !important;
    border-radius: 50%;
  }
  .astl-surface astl-steps[variant='pictures'] .astl-step-picture .astl-picture-handle {
    display: none;
  }
  .astl-surface astl-steps[variant='pictures'] .astl-step-picture > figcaption {
    padding: 0;
    border: 0;
  }
  .astl-surface astl-steps[variant='pictures'] > div > astl-step > .astl-step-picture img.ProseMirror-separator {
    display: none !important;
  }
  .astl-surface
    astl-steps[variant='pictures']
    figure.astl-step-picture:is(.ProseMirror-selectednode, .astl-figure-current)
    > .astl-picture {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
    anchor-name: --astl-picture;
  }
  @media (forced-colors: active) {
    .astl-surface astl-steps .astl-step-current {
      outline-color: Highlight;
    }
  }
`;

/**
 * Speech bubbles as the player draws them (`bubbleCss`), as wide as the surface lets them be. The one with the cursor,
 * which its form and the keys act on, has a dashed line in the accent colour around its box, outside it, so nothing
 * moves. A bubble without a word says what to write there, and one without a speaker asks who speaks: a press on who
 * speaks opens the form that says it. A picture that may not show leaves its round, with an edge of its own, as the fill
 * of high contrast is the page's.
 */
const bubbleStyles: CSSResult = css`
  ${unsafeCSS(bubbleCss('.astl-surface', '(max-inline-size: 30rem)', '(max-inline-size: 14rem)'))}
  .astl-surface astl-bubble > .astl-bubble-who {
    cursor: pointer;
  }
  .astl-surface span.astl-bubble-face {
    border: var(--astl-outline-width) solid var(--astl-line);
  }
  .astl-surface .astl-bubble-name[data-empty],
  .astl-surface .astl-bubble-words > [data-empty]::before {
    color: var(--astl-ink-muted);
    font-weight: 400;
  }
  .astl-surface .astl-bubble-words > [data-empty]::before {
    content: attr(data-placeholder);
    float: inline-start;
    block-size: 0;
    pointer-events: none;
  }
  .astl-surface astl-bubble.astl-bubble-current > .astl-bubble-say > .astl-bubble-words {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: 3px;
  }
  @media (forced-colors: active) {
    .astl-surface astl-bubble.astl-bubble-current > .astl-bubble-say > .astl-bubble-words {
      outline-color: Highlight;
    }
  }
`;

/**
 * Margin notes as the player draws them (`noteCss`), each where it is written, as wide as the text. The head says what it
 * points at after its label: a press there opens its form. The one with the cursor, which the form changes, has a dashed
 * line in the accent colour round its card, and so has what it points at.
 */
const noteStyles: CSSResult = css`
  ${unsafeCSS(noteCss('.astl-surface', CONTRAST))}
  .astl-surface .astl-note-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.75em;
    margin-block-end: 0.2em;
    cursor: pointer;
  }
  .astl-surface .astl-note-head > .astl-note-label {
    margin-block-end: 0;
  }
  .astl-surface .astl-note-about {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
  }
  .astl-surface .astl-note-sign {
    flex: none;
    inline-size: 1.1em;
    block-size: 1.1em;
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .astl-surface .astl-note-body > :first-child {
    margin-block-start: 0;
  }
  .astl-surface .astl-note-body > :last-child {
    margin-block-end: 0;
  }
  .astl-surface astl-note.astl-note-current {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: 3px;
  }
  .astl-surface .astl-note-target {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: 2px;
  }
  @media (forced-colors: active) {
    .astl-surface :is(astl-note.astl-note-current, .astl-note-target) {
      outline-color: Highlight;
    }
  }
`;

/**
 * Tables as the player draws them (`tableCss`), each in its box that scrolls sideways. The cell with the cursor, which
 * the table's commands act on, has a dashed line in the accent colour inside its edge, so nothing moves.
 */
const tableStyles: CSSResult = css`
  ${unsafeCSS(tableCss('.astl-surface', CONTRAST))}
  .astl-surface .astl-cell-current {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: calc(-2 * var(--astl-outline-width) - 1px);
  }
  @media (forced-colors: active) {
    .astl-surface .astl-cell-current {
      outline-color: Highlight;
    }
  }
`;

/**
 * Diagrams as the player draws them (`diagramCss`): the diagram's view holds the mark its layout watches the width by
 * and the lines' SVG beside the diagram. The box with the cursor, which Enter, Tab and the commands act on, has a dashed
 * line in the accent colour inside its edge, as a table's cell with the cursor has (a mind map's words get one too).
 */
const diagramStyles: CSSResult = css`
  ${unsafeCSS(diagramCss('.astl-surface', CONTRAST))}
  .astl-surface .astl-diagram-host {
    position: relative;
    margin-block: 0 var(--astl-space-5);
  }
  .astl-surface .astl-diagram-host > .astl-diagram-width {
    display: block;
    block-size: 0;
  }
  .astl-surface .astl-diagram-host > astl-diagram {
    margin-block-end: 0;
  }
  .astl-surface astl-diagram > astl-node.astl-node-current {
    outline: var(--astl-outline-width) dashed var(--astl-accent);
    outline-offset: calc(-2 * var(--astl-outline-width) - 1px);
  }
  .astl-surface astl-diagram > astl-node:empty::before {
    content: '';
    display: inline-block;
    min-inline-size: 3em;
  }
  @media (forced-colors: active) {
    .astl-surface astl-diagram > astl-node.astl-node-current {
      outline-color: Highlight;
    }
  }
`;

/**
 * Charts as the player draws them (`chartCss`): the chart's view puts the drawing (and its legend) above the chart, in a
 * host that carries the chart's type and look; the table under it is a table as any other.
 */
const chartStyles: CSSResult = css`
  ${unsafeCSS(chartCss('.astl-surface', CONTRAST))}
  .astl-surface .astl-chart-host {
    margin-block: 0 var(--astl-space-5);
  }
  .astl-surface .astl-chart-host > astl-chart {
    margin-block-end: 0;
  }
`;

const surfaceStyles: CSSResult = css`${baseSurfaceStyles}${pictureBarStyles}${listStyles}${zoneStyles}${wordStyles}${zonePalette}${layoutStyles}${badgeStyles}${formulaStyles}${frameStyles}${taskStyles}${stepsStyles}${bubbleStyles}${noteStyles}${tableStyles}${diagramStyles}${chartStyles}`;

/** Adopts the surface stylesheet into the document or shadow root holding `node`, once. */
export function adoptSurfaceStyles(node: Node): void {
  const root = node.getRootNode() as Partial<DocumentOrShadowRoot>;
  const sheet = surfaceStyles.styleSheet;
  if (sheet === undefined || root.adoptedStyleSheets === undefined) return;
  if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}
