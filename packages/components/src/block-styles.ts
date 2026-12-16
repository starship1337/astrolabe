/**
 * Shared CSS of the built-in question blocks (`display: 'block'`); fields in running text take `inline-styles.ts`.
 * Built-ins only: it loads with the element chunks, never with the player (other elements take `verdictStyles` and
 * `visuallyHidden` from `@astl/player`). One file per kind, neither importing the other, so each element loads
 * one shared chunk holding only rules it uses (the element budget counts that chunk for every element).
 *
 * An element lists these after its own rules: its own rules never restate them, and the verdict on a box wins over
 * the element's own states of the same specificity (selected, picked up). To refine one, use a more specific selector.
 */
import { verdictStyles, visuallyHidden } from '@astl/player';
import { type CSSResultGroup, css } from 'lit';

export const blockStyles: CSSResultGroup = [
  visuallyHidden,
  verdictStyles,
  // `hidden` hides the element and whatever takes focus shows the focus ring. Two classes for the element's boxes:
  // `astl-ring` draws the ring of the control inside the box instead of the control's own (a radio in its option, a
  // button in its card), and `astl-box` shows the box's `data-verdict` in its border (colour and style) and its fill
  // (the verdict's soft colour: the same rule in every type, the fields in running text included). The verdict's fill
  // replaces a pick's or a group's.
  // The mark an element measures its own width on (`WidthWatch`, width-watch.ts): a line of no height across it.
  css`
    .astl-width-mark {
      block-size: 0;
    }
  `,
  css`
    :host([hidden]) {
      display: none;
    }
    :focus-visible:not(.astl-ring *),
    .astl-ring:has(:focus-visible) {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
    .astl-ring :focus-visible {
      outline: none;
    }
    .astl-box[data-verdict] {
      border-color: var(--astl-verdict-color);
      border-style: var(--astl-verdict-border);
      background: var(--astl-verdict-soft);
    }
  `,
  // A fieldset whose legend holds the prompt and a hint, and the group verdict line at its end. The legend takes its
  // whole line, as a paragraph does: by itself it is as wide as its words, and a width in percent in the prompt, a
  // picture at its side and centred words would go by them. The hint is read by young students: UI size, never smaller,
  // and on the body face whatever face a look gives the prompt. Where the verdict line sits (its margins) is the
  // element's own.
  css`
    :host {
      display: block;
      margin-block: 0 var(--astl-space-5);
    }
    fieldset {
      min-inline-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      box-sizing: border-box;
      inline-size: 100%;
      margin-block-end: var(--astl-space-3);
      padding: 0;
      font-weight: 600;
    }
    legend > .hint {
      display: block;
      margin-block-start: var(--astl-space-1);
      color: var(--astl-ink-muted);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      font-weight: 400;
    }
    .group-verdict {
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-3);
      border-inline-start: var(--astl-focus-width) var(--astl-verdict-border) var(--astl-verdict-color);
    }
  `,
  // The "correct answer" line, alike in every type: the tick and its label in the success colour, the answer in ink,
  // at UI size; a long answer hyphenates in its own language. Where it sits is the element's own (the margin reset
  // has no specificity, so an element's own margins win).
  css`
    :where(.astl-solution) {
      margin: 0;
    }
    .astl-solution {
      color: var(--astl-ink);
      font-size: var(--astl-size-ui);
      font-weight: 600;
      line-height: 1.4;
      overflow-wrap: anywhere;
      hyphens: auto;
    }
    .astl-solution > .astl-verdict-icon {
      margin-inline-end: var(--astl-space-1);
      color: var(--astl-success);
      vertical-align: -0.2em;
    }
    .astl-solution-label {
      color: var(--astl-success);
    }
  `,
];
