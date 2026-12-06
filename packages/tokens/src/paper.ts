/**
 * Paper: ruled lines, squares or dots drawn behind text in the paper's own colour (`--astl-rule`, faint, grey in hc),
 * as a long answer's box has it and a page or a frame (`paper`). A module of its own, as box.ts: it goes only where
 * paper is drawn (the long answer, the player's module of styles).
 *
 * The rules are a line apart (`line`: the long answer's 1.75em, a page's or a frame's `--astl-paper-step`), each a
 * little under the baseline of its line, so text whose line height is the line sits on them. Squares are half a line
 * wide and high, a grid line on each rule. Dots sit on the rules a third of a line apart where one writes (`rules`, the
 * long answer), or in a grid half a line apart (`grid`, a page or a frame), as in a dotted notebook, the first half a
 * square in from the edge. Printed as drawn.
 */

/** Where each paper goes: one selector (or a list) for every element with paper, then one for each kind. */
export interface PaperSelectors {
  readonly any: string;
  readonly lines: string;
  readonly squares: string;
  readonly dots: string;
}

const LINE = 'var(--astl-paper-line)';
const RULE = 'var(--astl-paper-rule)';
const WIDTH = 'var(--astl-paper-width)';

/** The rules of paper `line` apart on the elements `on` names; `dots`: on the rules, or at the squares' corners. */
export function paperCss(on: PaperSelectors, line: string, dots: 'rules' | 'grid'): string {
  const radius = `calc(${WIDTH}*${dots === 'rules' ? '1.3' : '1.4'})`;
  const place =
    dots === 'rules'
      ? `background-size:calc(${LINE}/3) ${LINE};background-position:0 calc(${RULE} - ${LINE}/2)`
      : `background-size:calc(${LINE}/2) calc(${LINE}/2);background-position:0 calc(${RULE} - ${LINE}*3/4)`;
  return (
    `${on.any}{--astl-paper-line:${line};--astl-paper-rule:calc(${LINE}/2 + 0.45em);` +
    '--astl-paper-width:max(1px,0.06em);print-color-adjust:exact}' +
    `${on.lines}{background-image:linear-gradient(to bottom,transparent ${RULE},var(--astl-rule) ${RULE},` +
    `var(--astl-rule) calc(${RULE} + ${WIDTH}),transparent calc(${RULE} + ${WIDTH}));background-size:100% ${LINE}}` +
    `${on.squares}{background-image:linear-gradient(to bottom,var(--astl-rule) ${WIDTH},transparent ${WIDTH}),` +
    `linear-gradient(to right,var(--astl-rule) ${WIDTH},transparent ${WIDTH});` +
    `background-size:100% calc(${LINE}/2),calc(${LINE}/2) 100%;background-position:0 calc(${RULE} - ${LINE}/2),0 0}` +
    `${on.dots}{background-image:radial-gradient(circle,var(--astl-rule) ${radius},transparent calc(${radius} + 0.5px));` +
    `${place}}`
  );
}
