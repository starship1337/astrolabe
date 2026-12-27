/**
 * What a drawing looks like on the page, on its board and in a picture of it (picture.ts): the colours of its items,
 * and what its place has of its own (`drawn`).
 */
import type { DrawingColor } from '@astl/core/drawing';
import { type CSSResult, css } from 'lit';

/** The colours an item is drawn in: properties of its place, which follow the theme (`drawn`). */
export const INKS: Readonly<Record<DrawingColor, string>> = {
  ink: 'var(--pen-ink)',
  blue: 'var(--pen-blue)',
  red: 'var(--pen-red)',
  green: 'var(--pen-green)',
};

/** Behind the numbers of axes, which keeps them clear of the lines. */
export const PAPER = 'var(--astl-surface)';

/**
 * The place of a drawing: the pens' colours, the rules of its paper, and nothing of the text around it inherited, not
 * its size either, which the smallest scripts of a formula take from `--astl-size-small`.
 */
export const drawn: CSSResult = css`
  --pen-ink: var(--astl-ink);
  --pen-blue: var(--astl-pen-blue);
  --pen-red: var(--astl-pen-red);
  --pen-green: var(--astl-pen-green);
  --rule: color-mix(in srgb, var(--astl-rule) 62%, transparent);
  --astl-size-small: 14px;
  font: 600 20px / 1.3 var(--astl-font-body);
  letter-spacing: normal;
  text-align: start;
  text-indent: 0;
  text-transform: none;
  word-spacing: normal;
  print-color-adjust: exact;
`;
