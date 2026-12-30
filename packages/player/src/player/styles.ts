import { tokensCss } from '@astl/tokens';
import { type CSSResultGroup, css, unsafeCSS } from 'lit';
import { verdictStyles, visuallyHidden } from '../a11y.js';

export const playerStyles: CSSResultGroup = [
  // Tokens sit on :host so host pages can override any --astl-* property on <astl-player> itself.
  unsafeCSS(tokensCss(':host')),
  visuallyHidden,
  verdictStyles,
  css`
    :host {
      display: block;
      color: var(--astl-ink);
    }
    :host([hidden]) {
      display: none;
    }
    :host([field-look='line']) {
      --astl-field-edge: 0px;
      --astl-field-line: max(2px, var(--astl-outline-width));
      --astl-field-verdict-line: max(3px, var(--astl-outline-width));
      --astl-field-radius: 0;
      --astl-field-fill: transparent;
    }
    .root {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      padding: var(--astl-space-4);
      background: var(--astl-canvas);
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    .root > * {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 760px;
      margin-inline: auto;
    }
    .status {
      margin-block: 0;
      color: var(--astl-ink-muted);
    }
    .problem {
      margin-block: 0;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-danger);
      border-radius: var(--astl-radius-m);
      background: var(--astl-danger-soft);
      color: var(--astl-ink);
    }
  `,
  // The compiler's issues for the author: plain text, one per line, wrapped inside the column.
  css`
    .problem-details {
      margin-block: 0;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3) var(--astl-space-5);
    }
    .counter {
      margin-block: 0;
      font-weight: 600;
    }
    .progress {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .segment {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--astl-space-1);
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding-inline: var(--astl-space-2);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      text-decoration: none;
    }
    button.segment {
      cursor: pointer;
    }
  `,
  // Answered state by shape: a full circle for a fully answered page, a half full one for a partly answered one.
  css`
    .segment-icon {
      flex: none;
      inline-size: 0.875em;
      block-size: 0.875em;
    }
  `,
  // The one current-page cue: a filled button (plus aria-current).
  css`
    .segment[aria-current='step'] {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
    .timer {
      margin-block: 0;
      margin-inline-start: auto;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .timer-label {
      color: var(--astl-ink-muted);
      font-weight: 400;
    }
  `,
  // The card's edge keeps it visible where surface and canvas are the same colour (hc). One column that may be 0 at
  // its narrowest and as wide as the content at its widest (minmax(0, 1fr)): the content never sets the player's
  // minimum, so in a host's grid or flex row the player takes the width it is given (a wide table scrolls, a long
  // address breaks, a wide picture shrinks, inside it), and in a float or an inline-block the width its content
  // wants, up to its box. Once a size container (its content counted for nothing, and the player had no width in such
  // a box), the canvas measures its room (`data-tight`).
  css`
    .canvas {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      border: var(--astl-outline-width) solid var(--astl-line);
      padding: var(--astl-space-5);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font-size: var(--astl-size-content);
      line-height: var(--astl-line-height-content);
      overflow-wrap: break-word;
    }
    .canvas[hidden],
    astl-page[hidden] {
      display: none;
    }
    astl-doc,
    astl-page {
      display: block;
    }
    .canvas :where(p, ul, ol, blockquote) {
      margin-block: 0 var(--astl-space-4);
    }
    .canvas :where(h2, h3, h4) {
      margin-block: var(--astl-space-5) var(--astl-space-3);
      font-family: var(--astl-font-display);
      line-height: 1.25;
    }
  `,
  // A narrow player (a small phone, larger text) keeps more of its width for the exercise: less space around the card
  // and inside its sides, in two steps (`data-narrow`, from the player's own width; the second for about 200% text on
  // a phone). A phone of 360 px or more at 100% text keeps the full padding. The mark is what the player measures: as
  // wide as the player and 1rem tall, so a new root font size is a resize too, and it takes no room.
  css`
    .mark {
      block-size: 1rem;
      margin-block-end: -1rem;
    }
    .root[data-narrow] {
      padding: var(--astl-space-2);
    }
    .root[data-narrow] > .canvas {
      padding-inline: var(--astl-space-3);
    }
    .root[data-narrow='2'] {
      padding-inline: 0;
    }
    .root[data-narrow='2'] > .canvas {
      padding-inline: var(--astl-space-1);
    }
  `,
  // A Check element shows only where the help module draws it (practice that checks one question at a time).
  css`
    .canvas astl-check:not([data-shown]) {
      display: none;
    }
  `,
  // The card's padding is the space at its edges: no extra margin above a page's first block or below its last.
  css`
    .canvas astl-page > :first-child {
      margin-block-start: 0;
    }
    .canvas astl-page > :last-child {
      margin-block-end: 0;
    }
  `,
  // After the content headings and more specific than them: the page heading opens the card, no space above.
  css`
    .canvas .astl-page-heading {
      margin-block: 0 var(--astl-space-4);
      font-size: 1.3em;
    }
    .canvas :where(ul, ol) {
      padding-inline-start: var(--astl-space-5);
    }
  `,
  // A list item's text in a paragraph (the editor writes every item so) reads as bare text does: the first paragraph
  // runs on the marker's line, also with the marker inside (an author's `list-style-position`), and paragraphs add no
  // space between items.
  css`
    .canvas li > p {
      margin-block: 0;
    }
    .canvas li > p:first-child {
      display: inline;
    }
  `,
  // Only real links look like links (a sanitised link without a safe href is plain text).
  css`
    .canvas a[href] {
      color: var(--astl-accent);
    }
    .canvas code {
      font-family: var(--astl-font-mono);
      font-size: 0.9em;
    }
    .canvas mark {
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .canvas blockquote {
      margin-inline: 0;
      padding-inline-start: var(--astl-space-4);
      border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    }
  `,
  // A rule is its top border, in the text colour it has: an author's `color` or border colour changes it, their border
  // width and style its look. A shorter rule (an author's `width`) stays centred, as the browser places it.
  css`
    .canvas hr {
      margin-block: 0 var(--astl-space-4);
      border: 0;
      border-block-start: 1px solid;
      color: var(--astl-ink-muted);
    }
  `,
  // A component puts the pictures of a child on lines of their own (a card's picture above its label) by setting
  // --astl-picture-display: block on that child from its shadow root: its own CSS cannot reach the pictures inside.
  css`
    .canvas img {
      display: var(--astl-picture-display, inline);
      max-inline-size: 100%;
      block-size: auto;
      vertical-align: middle;
    }
    .canvas figure {
      margin-block: 0 var(--astl-space-4);
      margin-inline: 0;
    }
    .canvas figure :is(img, astl-figure, astl-music) {
      display: block;
    }
    .canvas :is(astl-figure, astl-music):not(:defined)::after {
      content: attr(alt);
    }
    .canvas figcaption {
      margin-block-start: var(--astl-space-2);
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .astl-notice {
      display: inline-block;
      margin-block: var(--astl-space-1);
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) solid var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
      font-size: var(--astl-size-small);
      line-height: 1.4;
    }

    .result {
      padding-block: var(--astl-space-4);
      padding-inline: var(--astl-space-5);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
    }
    .result-title {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.125rem;
    }
    .score {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.25rem;
      font-weight: 700;
    }
    .counts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-2) var(--astl-space-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .passed,
    .teacher,
    .compared,
    .practice {
      margin-block: var(--astl-space-2) 0;
      font-weight: 600;
    }

    .footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
    }
    .nav,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-2);
    }
    .actions {
      margin-inline-start: auto;
    }
    .hint {
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .button {
      box-sizing: border-box;
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--astl-duration-fast);
    }
    .button:hover {
      background: var(--astl-accent-soft);
    }
    .button.primary {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
    .button.primary:hover {
      text-decoration: underline;
    }
  `,
  // Unavailable, as the authoring kit draws it: a dashed edge and no fill, so it shows without colour too (in hc the
  // line and muted colours are as dark as the enabled ones). A button is never an answer box, so the dashed edge
  // never reads as a verdict.
  css`
    .button:disabled,
    .button[aria-disabled='true'] {
      border-color: var(--astl-line);
      border-style: dashed;
      background: transparent;
      color: var(--astl-ink-muted);
      text-decoration: none;
      cursor: not-allowed;
    }
    .practice-only {
      margin-block: 0;
      color: var(--astl-ink-muted);
    }
    .confirm {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
      inline-size: 100%;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .confirm p {
      margin-block: 0;
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
  `,
  // A check, a hint or a hand-in that takes a while (data-busy, after a moment, so a quick answer never flashes): a ring
  // turns in place of the button's name, in the text's colour so forced colours keep it. The name keeps its room (only
  // its glyphs go clear: forced colours leave the fill alone), so the button and its row never move, and it stays the
  // button's name for screen readers. Under reduced motion an ellipsis stands there instead.
  css`
    .button[data-busy] {
      position: relative;
      text-decoration: none;
      -webkit-text-fill-color: transparent;
    }
    .button[data-busy]::before {
      content: '';
      position: absolute;
      inset: 0;
      box-sizing: border-box;
      inline-size: 1em;
      block-size: 1em;
      margin: auto;
      border: 2px solid currentColor;
      border-inline-end-color: transparent;
      border-radius: 50%;
      animation: astl-busy 0.9s linear infinite;
    }
    @keyframes astl-busy {
      to {
        transform: rotate(1turn);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .button[data-busy]::before {
        content: '…';
        display: grid;
        place-content: center;
        inline-size: auto;
        block-size: auto;
        border: 0;
        border-radius: 0;
        animation: none;
        -webkit-text-fill-color: currentColor;
      }
    }
  `,
  // Forced colours draw a Canvas backplate behind text, which hides a HighlightText label on a Highlight fill. The
  // filled controls use only system colours there (the forced tokens), so they keep their own.
  css`
    @media (forced-colors: active) {
      .button.primary,
      .segment[aria-current='step'] {
        forced-color-adjust: none;
      }
    }
  `,
];
