/**
 * Shared CSS of the built-in fields in running text (`display: 'inline'`); question blocks take `block-styles.ts`
 * (why two files, and why an element lists these after its own rules: see there).
 */
import { verdictStyles, visuallyHidden } from '@astl/player';
import { type CSSResultGroup, css } from 'lit';

export const inlineStyles: CSSResultGroup = [
  visuallyHidden,
  verdictStyles,
  // Inline, so the field is part of the sentence: widths in percent refer to the line, the solution wraps like text
  // and a following full stop stays attached. `hidden` hides it. The focused control shows the focus ring inside its
  // edge, a pixel deeper than its width, over the inner part of its border: outside, it would cover the full stop right
  // after the field and the lines above and below, and room for it would move the text. A pixel deeper, it thickens the
  // frame even where the ring and the border share a colour (hc).
  css`
    :host {
      display: inline;
    }
    :host([hidden]) {
      display: none;
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: calc(-1px - var(--astl-focus-width));
    }
  `,
  // The field and its verdict icon never part, but in a table's cell (`--astl-inline-field-wrap: wrap`): there the
  // verdict goes under the field where the column has no room for it beside, so a check never widens the column. The
  // control looks like a text field, on the text's baseline, a little
  // taller than the text (at least 24 px: the WCAG 2.5.8 inline exception) and a little apart from the lines above and
  // below, so fields on two lines never touch. Its frame comes from the field look (`--astl-field-*`, which a player's
  // `field-look="line"` sets to a line under the field, as in a notebook): its top and sides, its line under it, its
  // corners and its fill; a verdict keeps that shape in its own colour and edge, the line under it thicker. An answer too long for its field ends in an ellipsis. A read-only
  // textarea wraps its answer (the field's nowrap would otherwise reach it) and is as tall as its lines (no input
  // minimum). Without field-sizing (Safari before 26.2, Firefox before 152) it keeps its rows and scrolls, so no
  // answer is cut off. A hair of room after the field (inside the tail the fields keep for punctuation), so a comma or
  // a full stop after it never touches its edge.
  css`
    .field {
      margin-inline-end: 0.2em;
      white-space: nowrap;
      text-wrap-mode: var(--astl-inline-field-wrap, nowrap);
    }
    .control {
      box-sizing: border-box;
      min-block-size: 1.75em;
      margin-block: 0.125em;
      margin-inline: 0;
      padding-block: 0;
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-block-width: var(--astl-field-edge, var(--astl-outline-width)) var(--astl-field-line, var(--astl-outline-width));
      border-inline-width: var(--astl-field-edge, var(--astl-outline-width));
      border-radius: var(--astl-field-radius, var(--astl-radius-s));
      background: var(--astl-field-fill, var(--astl-surface));
      color: var(--astl-ink);
      font: inherit;
      line-height: 1.4;
      text-overflow: ellipsis;
      vertical-align: baseline;
    }
    textarea.control {
      min-block-size: 0;
      resize: none;
      white-space: pre-wrap;
      overflow-wrap: var(--astl-inline-wrap, anywhere);
    }
    @supports not (field-sizing: content) {
      textarea.control {
        overflow-y: auto;
      }
    }
  `,
  // A placeholder in the muted ink, as in every field. Read-only without verdicts (review): an answer written on a
  // line, plainly not a box to type in or pick from.
  css`
    .control::placeholder {
      color: var(--astl-ink-muted);
      opacity: 1;
    }
    .control[readonly] {
      cursor: default;
    }
    .control[readonly]:not([data-verdict]) {
      border-color: transparent;
      border-block-end-color: var(--astl-outline);
      border-radius: 0;
      background: transparent;
    }
    .control[data-verdict] {
      border-color: var(--astl-verdict-color);
      border-style: var(--astl-verdict-border);
      border-block-end-width: var(--astl-field-verdict-line, var(--astl-field-line, var(--astl-outline-width)));
      background: var(--astl-verdict-soft);
    }
    .control[data-verdict='empty'] {
      background: var(--astl-field-fill, var(--astl-verdict-soft));
    }
  `,
  // The verdict icon's spacing is padding, so its box is exactly the room the field leaves for it. The solution is the
  // "correct answer" line of block-styles.ts in running text: the tick in the success colour, then the answer in ink
  // (its label is read, not shown), so it never reads as the answer the verdict before it marks. No end spacing: the
  // full stop after the field follows it directly. A long solution and a worked example still wrap in a player's
  // word, which never breaks around the field (`astl-word`, its nowrap reaching into the field), and the solution may
  // start a line of its own (the zero-width space it opens with): a long one never makes the word wider than its line.
  css`
    .field > .astl-verdict {
      padding-inline-start: var(--astl-space-1);
      vertical-align: middle;
    }
    .solution {
      margin-inline-start: var(--astl-space-1);
      color: var(--astl-ink);
      font-weight: 600;
      overflow-wrap: var(--astl-inline-wrap, anywhere);
      hyphens: var(--astl-inline-hyphens, auto);
    }
    .solution,
    .example {
      text-wrap-mode: wrap;
    }
    .solution::before {
      content: '\\200b';
    }
    .solution > .astl-verdict-icon {
      margin-inline-end: 0.15em;
      color: var(--astl-success);
      vertical-align: -0.15em;
    }
  `,
];
