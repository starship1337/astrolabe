/**
 * The look of formulas (`<math>`): a module of its own, as ink.ts, for where formulas are drawn (the player's module of
 * formulas and help, the elements that copy their items into their own shadow roots, the editor's surface).
 *
 * Browsers draw MathML themselves; these rules only make formulas fit exercises read by young students:
 * - the math face is the token `font-math` (a host's own web font, Latin Modern Math or STIX Two Math say, applies to
 *   formulas only, so a page without them never downloads it);
 * - a formula in running text draws its fractions at full size, as exercise books print them, unless it says
 *   otherwise (`displaystyle`);
 * - indices and exponents never go under the small text size;
 * - `menclose` draws the lines it names (over, under, a box), which MathML Core leaves to the page;
 * - a table cell lines up as `columnalign` says (cases, systems of equations).
 */

/** The rules of the formulas in the content matched by `scope` (`''` for a whole shadow root). */
export function mathCss(scope: string): string {
  const s = scope === '' ? '' : `${scope} `;
  const line = 'max(1px,.066em) solid';
  return (
    `${s}math{font-family:var(--astl-font-math)}` +
    `${s}math:not([displaystyle]){math-style:normal}` +
    `${s}:is(msub,msup,msubsup,mmultiscripts,mroot)>:not(:first-child){` +
    'font-size:max(var(--astl-size-small),.71em)}' +
    `${s}menclose[notation~='top']{border-block-start:${line};padding-block-start:.12em}` +
    `${s}menclose[notation~='bottom']{border-block-end:${line};padding-block-end:.12em}` +
    `${s}menclose[notation~='box']{border:${line};padding:.12em .2em}` +
    `${s}mtd[columnalign='left']{text-align:start}` +
    `${s}mtd[columnalign='right']{text-align:end}`
  );
}
