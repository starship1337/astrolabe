/**
 * The formula field of formula gaps: what a student types a formula with. A text field for the notation of
 * `@astl/core/formula`, a panel over it with a live preview drawn as MathML and a palette of signs, and the formula
 * drawn in the field while it has no focus: a controller (`FormulaField`) that the element creates, renders and feeds
 * its value, with the reader of the notation, the palette and its rules, the drawing and the panel's look.
 *
 * Loaded on first use (a dynamic import in the gap's element): never in a player's first load, never with text gaps.
 */

import { type Direction, type GroupVerdict, icuFormatter, type MessageParams } from '@astl/core';
import type { MathNode } from '@astl/core/formula';
import { type Formula, type FormulaNotation, formulaText, mathNodes, readFormula } from '@astl/core/formula';
import { MATHML_NAMESPACE } from '@astl/core/mathml';
import { mathCss } from '@astl/tokens';
import {
  type CSSResult,
  css,
  html,
  nothing,
  type ReactiveController,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { verdictIcon } from '../a11y.js';
import en from '../messages/formula-field/en.json' with { type: 'json' };
import pl from '../messages/formula-field/pl.json' with { type: 'json' };

export type { Formula, FormulaNotation };
export { formulaText, readFormula };

/**
 * A sign of the palette: its name (the message `ui.key.<id>`), what its button shows, what it writes at the caret and,
 * over a selection, what it writes around it (`$` stands for the selection). `‸` marks where the caret goes; without
 * one, after what was written. A plain sign's glyph is its name: a letter or an element's symbol, which screen readers
 * say as it is.
 */
export interface PaletteKey {
  readonly id: string;
  readonly glyph: string;
  readonly write: string;
  readonly wrap?: string;
  readonly plain?: boolean;
  /** An element's kind (the periodic table's keys), which tints its key: the message `ui.element.<group>` names it. */
  readonly group?: ElementGroup;
}

/** The kinds of element the periodic table tints, as school tables do (the message `ui.group.<kind>` names each). */
export type ElementGroup =
  | 'alkali'
  | 'alkaline'
  | 'transition'
  | 'metal'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble'
  | 'lanthanoid'
  | 'actinoid';

/**
 * A tab of the palette: its name (the message `ui.tab.<id>`) and its signs, in a row that wraps (`keys`) or in a
 * table (`rows`: the periodic table), whose cells keep their places: null for an empty cell, an empty row for a break.
 */
export interface PaletteTab {
  readonly id: string;
  readonly keys?: readonly PaletteKey[];
  readonly rows?: readonly (readonly (PaletteKey | null)[])[];
}

/**
 * The field's own words (the preview's, the palette's and its signs' names) in English and Polish: they come with the
 * field, never with a text gap. A host's catalog for the gap's namespace wins over them, as for the gap's own words.
 */
const OWN_MESSAGES: Readonly<Record<string, Readonly<Record<string, string>>>> = { en, pl };

/** Where the caret goes in what a sign writes. */
const CARET = '‸';

const sign = (id: string, glyph: string, write = glyph, wrap?: string): PaletteKey =>
  wrap === undefined ? { id, glyph, write } : { id, glyph, write, wrap };
/** A sign that stands between two parts, with a space on each side (`x + `). */
const between = (id: string, glyph: string): PaletteKey => sign(id, glyph, ` ${glyph} `);
/** A function by its name: before its argument (`sin x`), or around a selection (`sin(x+1)`). */
const named = (name: string): PaletteKey => sign(name, name, ` ${name} `, ` ${name}($)`);
const plain = (glyph: string, id = glyph): PaletteKey => ({ id, glyph, write: glyph, plain: true });

const BASIC: readonly PaletteKey[] = [
  sign('fraction', 'a/b', '/', '($)/'),
  sign('power', 'xⁿ', '^', '($)^'),
  sign('index', 'xₙ', '_', '($)_'),
  sign('root', '√', `√(${CARET})`, '√($)'),
  sign('cubeRoot', '∛', `∛(${CARET})`, '∛($)'),
  sign('nthRoot', 'ⁿ√', `\\sqrt[${CARET}]{}`, `\\sqrt[${CARET}]{$}`),
  sign('brackets', '( )', `(${CARET})`, '($)'),
  sign('abs', '|x|', `|${CARET}|`, '|$|'),
  sign('times', '·'),
  sign('divide', ':'),
  between('pm', '±'),
  sign('pi', 'π'),
  sign('percent', '%'),
  sign('degree', '°'),
];

const RELATIONS: readonly PaletteKey[] = [
  between('eq', '='),
  between('ne', '≠'),
  between('approx', '≈'),
  between('lt', '<'),
  between('gt', '>'),
  between('le', '≤'),
  between('ge', '≥'),
  between('in', '∈'),
  between('notin', '∉'),
  between('subset', '⊂'),
  between('cup', '∪'),
  between('cap', '∩'),
  sign('empty', '∅'),
  sign('infinity', '∞'),
];

const GEOMETRY: readonly PaletteKey[] = [
  sign('angle', '∠'),
  sign('triangle', '△'),
  between('perp', '⊥'),
  between('parallel', '∥'),
  sign('degree', '°'),
  sign('prime', '′'),
];

const GREEK: readonly PaletteKey[] = [...'αβγδεθλμρστφωΔΣΩ'].map((letter) => plain(letter));

/** Functions by their names; the tangent and cotangent as the content's language writes them (Polish: tg, ctg). */
const functionsOf = (polish: boolean): readonly PaletteKey[] => [
  named('sin'),
  named('cos'),
  named(polish ? 'tg' : 'tan'),
  named(polish ? 'ctg' : 'cot'),
  named('log'),
  sign('logBase', 'logₐ', ` log_${CARET}`, ` log_${CARET}($)`),
  named('ln'),
];

const REACTIONS: readonly PaletteKey[] = [
  between('arrow', '→'),
  between('equilibrium', '⇌'),
  between('plus', '+'),
  sign('gas', '↑', ' ↑'),
  sign('precipitate', '↓', ' ↓'),
  sign('charge', 'ⁿ⁺', '^'),
  sign('hydrate', '·'),
  sign('brackets', '( )', `(${CARET})`, '($)'),
  sign('solid', '(s)'),
  sign('liquid', '(l)'),
  sign('gasState', '(g)'),
  sign('aqueous', '(aq)'),
];

/**
 * The elements of each kind, in the legend's order, as school tables tint them: the superheavy elements take their
 * group's kind (Rf to Cn transition metals, Nh to Lv other metals, Ts a halogen, Og a noble gas), zinc, cadmium and
 * mercury are transition metals, and the metalloids are B, Si, Ge, As, Sb and Te (Po another metal, At a halogen).
 */
export const ELEMENT_GROUPS: Readonly<Record<ElementGroup, string>> = {
  alkali: 'Li Na K Rb Cs Fr',
  alkaline: 'Be Mg Ca Sr Ba Ra',
  transition:
    'Sc Ti V Cr Mn Fe Co Ni Cu Zn Y Zr Nb Mo Tc Ru Rh Pd Ag Cd Hf Ta W Re Os Ir Pt Au Hg Rf Db Sg Bh Hs Mt Ds Rg Cn',
  metal: 'Al Ga In Sn Tl Pb Bi Po Nh Fl Mc Lv',
  metalloid: 'B Si Ge As Sb Te',
  nonmetal: 'H C N O P S Se',
  halogen: 'F Cl Br I At Ts',
  noble: 'He Ne Ar Kr Xe Rn Og',
  lanthanoid: 'La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu',
  actinoid: 'Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr',
};

/** An element's kind by its symbol. */
const GROUP_OF: ReadonlyMap<string, ElementGroup> = new Map(
  (Object.entries(ELEMENT_GROUPS) as [ElementGroup, string][]).flatMap(([group, symbols]) =>
    symbols.split(' ').map((symbol) => [symbol, group] as const),
  ),
);

/** The periodic table: 18 groups, periods 1 to 7, a break, then the lanthanoids and the actinoids. */
const PERIODIC_TABLE = [
  'H . . . . . . . . . . . . . . . . He',
  'Li Be . . . . . . . . . . B C N O F Ne',
  'Na Mg . . . . . . . . . . Al Si P S Cl Ar',
  'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
  'Cs Ba . Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
  'Fr Ra . Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
  '',
  '. . La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu .',
  '. . Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr .',
].map((row) =>
  row === ''
    ? []
    : row.split(' ').map((symbol): PaletteKey | null => {
        if (symbol === '.') return null;
        const group = GROUP_OF.get(symbol);
        return group === undefined
          ? plain(symbol, `element-${symbol}`)
          : { ...plain(symbol, `element-${symbol}`), group };
      }),
);

const MATHS_TABS = (polish: boolean): readonly PaletteTab[] => [
  { id: 'basic', keys: BASIC },
  { id: 'relations', keys: RELATIONS },
  { id: 'geometry', keys: GEOMETRY },
  { id: 'greek', keys: GREEK },
  { id: 'functions', keys: functionsOf(polish) },
];

const CHEMISTRY_TABS: readonly PaletteTab[] = [
  { id: 'reactions', keys: REACTIONS },
  { id: 'elements', rows: PERIODIC_TABLE },
];

/** The palette of a notation, its tabs in the order they show; `lang` is the content's language. */
export function paletteOf(notation: FormulaNotation, lang = ''): readonly PaletteTab[] {
  return notation === 'chemistry' ? CHEMISTRY_TABS : MATHS_TABS(lang.split('-')[0]?.toLowerCase() === 'pl');
}

/** The super- and subscript characters of signs' glyphs, by where they stand and what they are. */
const GLYPH_SCRIPTS: Readonly<Record<string, readonly ['sup' | 'sub', string]>> = {
  ⁿ: ['sup', 'n'],
  '⁺': ['sup', '+'],
  '⁻': ['sup', '−'],
  ₙ: ['sub', 'n'],
  ₐ: ['sub', 'a'],
  ₖ: ['sub', 'k'],
};

/**
 * A sign's glyph in runs of plain text and scripts (`xⁿ` is x and a raised n), for its button to draw the scripts as
 * raised or lowered letters of the math face: the Unicode super- and subscript characters lie outside the math face of
 * many hosts (a subset of it), and a fallback face drew them.
 */
export function glyphRuns(
  glyph: string,
): readonly { readonly place: 'text' | 'sup' | 'sub'; readonly text: string }[] {
  const runs: { place: 'text' | 'sup' | 'sub'; text: string }[] = [];
  for (const ch of glyph) {
    const [place, text]: readonly ['text' | 'sup' | 'sub', string] = GLYPH_SCRIPTS[ch] ?? ['text', ch];
    const last = runs.at(-1);
    if (last?.place === place) last.text += text;
    else runs.push({ place, text });
  }
  return runs;
}

/** Every sign of a tab, in order. */
export const keysOf = (tab: PaletteTab): readonly PaletteKey[] =>
  tab.keys ?? (tab.rows ?? []).flatMap((row) => row.filter((cell): cell is PaletteKey => cell !== null));

/** A field's text and its caret after an edit. */
export interface Edit {
  readonly text: string;
  readonly caret: number;
}

/**
 * Writes a sign at the caret, or around the selection (`from` to `to`). A space it starts or ends with is left out
 * next to a space already there (and at the start of the text), so `x ` and the plus key make `x + `, not `x  + `.
 */
export function press(key: PaletteKey, text: string, from: number, to: number): Edit {
  const selected = text.slice(from, to);
  let written = selected === '' ? key.write : (key.wrap ?? key.write).replace('$', selected);
  const before = text.slice(0, from);
  const after = text.slice(to);
  if ((before === '' || before.endsWith(' ')) && written.startsWith(' ')) written = written.slice(1);
  if (after.startsWith(' ') && written.endsWith(' ')) written = written.slice(0, -1);
  const mark = written.indexOf(CARET);
  const clean = written.replace(CARET, '');
  return { text: before + clean + after, caret: before.length + (mark < 0 ? clean.length : mark) };
}

/** Shortcuts as students type them: the sequence that ends at the caret and what it becomes. */
const SHORTCUTS: Readonly<Record<FormulaNotation, readonly (readonly [string, string])[]>> = {
  maths: [
    ['<=', '≤'],
    ['>=', '≥'],
    ['!=', '≠'],
    ['+-', '±'],
    ['*', '·'],
  ],
  chemistry: [
    ['<->', '↔'],
    ['<=>', '⇌'],
    ['->', '→'],
  ],
};

/** The field's text with a typing shortcut that ends at the caret turned into its sign; null when none does. */
export function shortcut(text: string, caret: number, notation: FormulaNotation): Edit | null {
  const before = text.slice(0, caret);
  const found = SHORTCUTS[notation].find(([typed]) => before.endsWith(typed));
  if (found === undefined) return null;
  const [typed, sign] = found;
  const start = caret - typed.length;
  return { text: text.slice(0, start) + sign + text.slice(caret), caret: start + sign.length };
}

/** A formula as MathML elements, in the MathML namespace, with no `style` attribute (a strict CSP draws it). */
export function drawFormula(formula: Formula): Element {
  const build = (node: MathNode): Node => {
    if (typeof node === 'string') return document.createTextNode(node);
    const el = document.createElementNS(MATHML_NAMESPACE, node.tag);
    for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
    for (const child of node.children) el.append(build(child));
    return el;
  };
  return build(mathNodes(formula.tree)) as Element;
}

/**
 * The key in the nearest row above (`direction` -1) or below (1) `key` that stands closest to it across, by where the
 * keys are drawn: one way for a row that wraps and for a table with empty cells. Undefined in the first or last row.
 */
export function nearestAcross(
  keys: readonly HTMLElement[],
  key: HTMLElement,
  direction: -1 | 1,
): HTMLButtonElement | undefined {
  const box = key.getBoundingClientRect();
  const across = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return Math.abs(b.left + b.width / 2 - (box.left + box.width / 2));
  };
  const beyond = keys.filter((el) => {
    const b = el.getBoundingClientRect();
    return direction < 0 ? b.bottom <= box.top + 1 : b.top >= box.bottom - 1;
  });
  if (beyond.length === 0) return undefined;
  const tops = beyond.map((el) => el.getBoundingClientRect().top);
  const row = direction < 0 ? Math.max(...tops) : Math.min(...tops);
  const inRow = beyond.filter((el) => Math.abs(el.getBoundingClientRect().top - row) < 1);
  return inRow.reduce((best, el) => (across(el) < across(best) ? el : best)) as HTMLButtonElement;
}

/**
 * The panel over a field while it has the focus: in the top layer (a manual popover), anchored to the field, centred on
 * it and moved into the window, as wide as its palette needs and never wider than the window, wherever the field
 * stands (from the field's start it had only the room beside it: on a phone, a field in the right half of the line got
 * a narrow panel with its tabs one under another). Over the field, not under it: under it the panel covered the next
 * fields, which a student goes on to, and on a phone the keyboard covered the panel; under it only where there is no
 * room above. Pointers pass through it but for its buttons, so a click on what it covers still lands there. A preview
 * of the formula, larger than the text, on a soft ground; under it the palette's tabs, the one shown marked in the
 * accent, and its signs, whose buttons are at least the WCAG target and write in the math face. The periodic table
 * keeps its 18 groups: the panel widens for it, and where the window is narrower than the table, the table scrolls
 * across. In a dialog (`inline`) the field is one column of the preview, the field, the tabs and the signs, the panel
 * always open with no frame of its own, and the periodic table keeps its 18 groups in the dialog's width with an
 * editor's denser keys. An element's kind tints its key and the legend's swatch under the table: the kind's colour
 * mixed into the surface, so the ink keeps its contrast in every theme; a host sets the ten colours with
 * --astl-element-<kind>. A part still to type shows as a box in the muted ink; what the notation does not know,
 * underlined in the danger colour (and named in the field's description: never by colour alone).
 */
export const panelStyles: CSSResult = css`
  .panel {
    position: fixed;
    position-anchor: --astl-formula;
    position-area: block-start span-all;
    position-try-fallbacks: flip-block;
    justify-self: anchor-center;
    box-sizing: border-box;
    inset: auto;
    margin-block: 0 var(--astl-space-1);
    margin-inline: var(--astl-space-2);
    pointer-events: none;
    max-inline-size: min(36rem, calc(100vw - 2 * var(--astl-space-2)));
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised, var(--astl-surface));
    color: var(--astl-ink);
    font: inherit;
    line-height: 1.4;
    white-space: normal;
    overflow: visible;
  }
  .panel:popover-open {
    display: grid;
    gap: var(--astl-space-2);
  }
  .gap.inline {
    display: grid;
    gap: var(--astl-space-2);
  }
  .panel.inline {
    display: contents;
  }
  .panel.inline[hidden] {
    display: none;
  }
  .panel.inline .preview {
    order: -1;
    justify-content: center;
    min-block-size: 5rem;
  }
  .panel.inline .palette.table {
    grid-template-columns: repeat(18, minmax(2rem, 1fr));
  }
  .panel.inline .palette.table .key {
    min-inline-size: 2rem;
    min-block-size: 2rem;
  }
  .panel.inline .preview math {
    font-size: 2.25em;
  }
  .panel.inline .preview-label {
    position: absolute;
    clip-path: inset(50%);
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
  }
  .preview {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-3);
    min-block-size: 3rem;
    padding: var(--astl-space-1) var(--astl-space-2);
    border-radius: var(--astl-radius-s);
    background: var(--astl-accent-soft);
  }
  .preview-label {
    color: var(--astl-ink-muted);
    font-size: max(var(--astl-size-small, 14px), 0.85em);
    font-weight: 700;
  }
  .preview math {
    font-size: 1.5em;
  }
  .panel.wide {
    max-inline-size: min(54rem, calc(100vw - 2 * var(--astl-space-2)));
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-1);
  }
  .tab {
    pointer-events: auto;
    box-sizing: border-box;
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding: 0 var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: max(var(--astl-size-small, 14px), 0.9em);
    cursor: pointer;
  }
  .tab:hover {
    background: var(--astl-accent-soft);
  }
  .tab[aria-selected='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    font-weight: 700;
  }
  .tab:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: 2px;
  }
  .palette {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-1);
  }
  .palette.table {
    display: grid;
    grid-template-columns: repeat(18, minmax(var(--astl-target-min, 44px), 1fr));
    gap: 2px;
    overflow-x: auto;
    pointer-events: auto;
  }
  .palette.table .key {
    min-block-size: 2.25rem;
    padding: 0;
    font-size: 1em;
  }
  [data-group='alkali'] {
    --astl-element: var(--astl-element-alkali, #e5484d);
  }
  [data-group='alkaline'] {
    --astl-element: var(--astl-element-alkaline, #f76b15);
  }
  [data-group='transition'] {
    --astl-element: var(--astl-element-transition, #e5b72d);
  }
  [data-group='metal'] {
    --astl-element: var(--astl-element-metal, #8b8d98);
  }
  [data-group='metalloid'] {
    --astl-element: var(--astl-element-metalloid, #a2a03b);
  }
  [data-group='nonmetal'] {
    --astl-element: var(--astl-element-nonmetal, #46a758);
  }
  [data-group='halogen'] {
    --astl-element: var(--astl-element-halogen, #05a2c2);
  }
  [data-group='noble'] {
    --astl-element: var(--astl-element-noble, #8e4ec6);
  }
  [data-group='lanthanoid'] {
    --astl-element: var(--astl-element-lanthanoid, #d6409f);
  }
  [data-group='actinoid'] {
    --astl-element: var(--astl-element-actinoid, #a18072);
  }
  .palette.table .key[data-group],
  .legend .swatch {
    border-color: color-mix(in srgb, var(--astl-element) 55%, var(--astl-outline));
    background: color-mix(in srgb, var(--astl-element) 24%, var(--astl-surface));
  }
  .palette.table .key[data-group]:hover {
    background: color-mix(in srgb, var(--astl-element) 42%, var(--astl-surface));
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-1) var(--astl-space-3);
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--astl-ink);
    font-size: max(var(--astl-size-small, 14px), 0.85em);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: var(--astl-space-1);
  }
  .legend .swatch {
    box-sizing: border-box;
    inline-size: 1em;
    block-size: 1em;
    border-width: var(--astl-outline-width);
    border-style: solid;
    border-radius: var(--astl-radius-s);
  }
  .table-break {
    grid-column: 1 / -1;
    block-size: var(--astl-space-1);
  }
  .key {
    pointer-events: auto;
    display: inline-grid;
    place-items: center;
    box-sizing: border-box;
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding: 0 var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-family: var(--astl-font-math);
    font-size: 1.2em;
    line-height: 1;
    cursor: pointer;
  }
  .key:hover {
    background: var(--astl-accent-soft);
  }
  .key:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: 2px;
  }
  .key sup,
  .key sub {
    font-size: 0.7em;
    line-height: 0;
  }
  .key-frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.7em;
    font-style: italic;
    line-height: 1.05;
  }
  .key-frac > span:nth-child(2) {
    align-self: stretch;
    border-block-start: max(1px, 0.08em) solid currentColor;
  }
  [data-empty] {
    color: var(--astl-ink-muted);
  }
  [data-error] {
    color: var(--astl-danger);
    text-decoration: underline;
  }
`;

/** What a field adopts once this module is there: the look of formulas, and the panel's. */
export const formulaFieldStyles: readonly CSSResult[] = [unsafeCSS(mathCss('')), panelStyles];

/** What a formula field needs of the element that shows it. */
export interface FormulaHost {
  readonly renderRoot: HTMLElement | DocumentFragment;
  addController(controller: ReactiveController): void;
  requestUpdate(): void;
  /** Reports the field's value: LaTeX, `''` for no answer; and the text as typed. */
  report(value: string, text: string): void;
  /** A message of the element's namespace in the UI language. */
  t(key: string, params?: MessageParams): string;
  readonly ui: { readonly lang: string; readonly dir: Direction };
}

/** What a render of the field takes from its element. */
export interface FieldView {
  readonly label: string;
  readonly verdict: GroupVerdict | null;
  readonly disabled: boolean;
  /** Width at rest, in characters. */
  readonly size: number;
  readonly lang: string;
  /** Ids in the element's root that describe the field too (its verdict, its solution). */
  readonly describedBy: readonly string[];
  /** What goes right after the field in its box, and after the box: its verdict and solution (`afterControl`). */
  readonly inField: TemplateResult | typeof nothing;
  readonly afterField: TemplateResult | typeof nothing;
}

/** How a field is laid out and what its palette holds beyond the notation's own. */
export interface FieldOptions {
  /** The panel in the flow under the field and always open (a dialog's), not over it while it has the focus. */
  readonly inline?: boolean;
  /** Tabs after the notation's own: an author's signs that write LaTeX (sums, integrals, limits). */
  readonly extraTabs?: (notation: FormulaNotation) => readonly PaletteTab[];
  /** Draws a text the notation's reader cannot read (LaTeX a converter draws); null: as the reader draws it. */
  readonly preview?: (text: string, formula: Formula) => Element | null;
}

const MAX_LENGTH = 500;

/**
 * A formula field: its text, the panel over it while it has the focus (a live preview and the palette in tabs), the
 * formula drawn in it at rest. Keyboard: the down arrow goes from the field to the signs of the tab shown, the arrows
 * move among them (up and down by rows, as they are drawn), Enter or Space writes a sign and goes back to the field;
 * up from the first row goes to the tabs, where the left and right arrows show another tab and the down arrow goes to
 * its signs; Escape goes back to the field, and in the field closes the panel. A pointer on a sign or a tab keeps the
 * focus in the field (its caret, its selection).
 */
export class FormulaField implements ReactiveController {
  readonly #host: FormulaHost;
  #notation: FormulaNotation;
  readonly #decimalComma: boolean;
  readonly #options: FieldOptions;
  #text = '';
  /** The value the text made or was given: a new value from outside (a restored answer) refills the text. */
  #value = '';
  #open = false;
  #dismissed = false;
  #disabled = false;
  /** The field's selection when it last had the focus: where a sign written from the keyboard goes. */
  #selection: readonly [number, number] = [0, 0];
  /** The formulas drawn, by place and LaTeX: a node shows in one place, and a render that changes nothing keeps it. */
  readonly #drawings = new Map<string, Element>();
  /** The palette's tab shown, kept while the field lives; its tabs, as the last render drew them. */
  #tab = 0;
  #tabs: readonly PaletteTab[] = [];
  /** A tab chosen from the keyboard takes the focus once it is drawn. */
  #focusTab = false;

  constructor(
    host: FormulaHost,
    notation: FormulaNotation,
    decimalComma: boolean,
    options: FieldOptions = {},
  ) {
    this.#host = host;
    this.#notation = notation;
    this.#decimalComma = decimalComma;
    this.#options = options;
    host.addController(this);
  }

  /** The notation now read: another one shows its own palette from its first tab and reads the text anew. */
  get notation(): FormulaNotation {
    return this.#notation;
  }

  set notation(notation: FormulaNotation) {
    if (notation === this.#notation) return;
    this.#notation = notation;
    this.#tab = 0;
    this.#drawings.clear();
    this.#value = this.#text.trim() === '' ? '' : this.read(this.#text).latex;
    this.#host.report(this.#value, this.#text);
    this.#host.requestUpdate();
  }

  /** The text as typed. */
  get text(): string {
    return this.#text;
  }

  /** A word of the field in the UI language: the host's catalog for the gap first, then the field's own. */
  #t(key: string, params?: MessageParams): string {
    const hosts = this.#host.t(key, params);
    if (hosts !== key) return hosts;
    const lang = this.#host.ui.lang;
    const own = OWN_MESSAGES[lang.split('-')[0]?.toLowerCase() ?? ''] ?? OWN_MESSAGES.en;
    const message = own?.[key] ?? OWN_MESSAGES.en?.[key];
    return message === undefined ? key : icuFormatter.format(message, params ?? {}, lang);
  }

  /** Reads a formula in this field's notation. */
  read(text: string): Formula {
    return readFormula(text, { notation: this.#notation, decimalComma: this.#decimalComma });
  }

  /** The element's value, when it changed from outside (a restored answer): shown as students type it. */
  restore(value: string): void {
    if (value === this.#value) return;
    this.#value = value;
    this.#text = value === '' ? '' : this.read(value).shown;
  }

  /** Shows `text` as it is written: a host's own text (an author's), not an answer to restore. */
  setText(text: string): void {
    this.#text = text;
    this.#value = text.trim() === '' ? '' : this.read(text).latex;
  }

  hostUpdated(): void {
    if (this.#focusTab) {
      this.#focusTab = false;
      this.#host.renderRoot.querySelector<HTMLButtonElement>('.tab[aria-selected="true"]')?.focus();
    }
    const panel = this.#host.renderRoot.querySelector<HTMLElement>('.panel[popover]');
    if (panel === null || typeof panel.showPopover !== 'function' || !panel.isConnected) return;
    const open = panel.matches(':popover-open');
    if (!panel.hidden && !open) panel.showPopover();
    else if (panel.hidden && open) panel.hidePopover();
  }

  get #input(): HTMLInputElement | null {
    return this.#host.renderRoot.querySelector<HTMLInputElement>('.formula-input');
  }

  #drawing(formula: Formula, where: string): Element {
    const key = `${where}\u0000${formula.latex}`;
    let drawn = this.#drawings.get(key);
    if (drawn === undefined) {
      drawn = drawFormula(formula);
      for (const old of [...this.#drawings.keys()])
        if (old.startsWith(`${where}\u0000`)) this.#drawings.delete(old);
      this.#drawings.set(key, drawn);
    }
    return drawn;
  }

  /** The text set: its value reported, the panel open while the field has the focus. */
  #set(text: string): void {
    this.#text = text;
    this.#value = text.trim() === '' ? '' : this.read(text).latex;
    this.#dismissed = false;
    this.#open = !this.#disabled;
    this.#host.report(this.#value, text);
    this.#host.requestUpdate();
  }

  #onInput = (event: InputEvent): void => {
    const input = event.target as HTMLInputElement;
    let text = input.value;
    if (event.inputType?.startsWith('insert')) {
      const edit = shortcut(text, input.selectionStart ?? text.length, this.#notation);
      if (edit !== null) {
        text = edit.text;
        input.value = text;
        input.setSelectionRange(edit.caret, edit.caret);
      }
    }
    this.#set(text);
  };

  #keep = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    this.#selection = [input.selectionStart ?? 0, input.selectionEnd ?? 0];
  };

  #onFocusIn = (): void => {
    const open = !this.#disabled && !this.#dismissed;
    if (open === this.#open) return;
    this.#open = open;
    this.#host.requestUpdate();
  };

  #onFocusOut = (event: FocusEvent): void => {
    if (this.#options.inline === true) return;
    const next = event.relatedTarget as Node | null;
    if (next !== null && this.#host.renderRoot.contains(next)) return;
    this.#open = false;
    this.#dismissed = false;
    this.#host.requestUpdate();
  };

  #onFieldKey = (event: KeyboardEvent): void => {
    const open = this.#open || this.#options.inline === true;
    if (event.ctrlKey || event.metaKey || event.isComposing || !open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.#keep(event);
      this.#host.renderRoot.querySelector<HTMLButtonElement>('.key')?.focus();
    } else if (event.key === 'Escape' && this.#options.inline !== true) {
      event.preventDefault();
      this.#open = false;
      this.#dismissed = true;
      this.#host.requestUpdate();
    }
  };

  /** The arrow keys' steps along a row: forward and back, as the UI's direction reads. */
  #along(event: KeyboardEvent): number {
    const rtl = this.#host.ui.dir === 'rtl';
    if (event.key === 'ArrowRight') return rtl ? -1 : 1;
    if (event.key === 'ArrowLeft') return rtl ? 1 : -1;
    return 0;
  }

  #onPaletteKey = (event: KeyboardEvent): void => {
    const keys = [...this.#host.renderRoot.querySelectorAll<HTMLButtonElement>('.key')];
    const key = event.target as HTMLButtonElement;
    const at = keys.indexOf(key);
    const step = this.#along(event);
    let next: HTMLButtonElement | undefined;
    if (step !== 0) next = keys[(at + step + keys.length) % keys.length];
    else if (event.key === 'Home' || event.key === 'End')
      next = keys[event.key === 'Home' ? 0 : keys.length - 1];
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      next = nearestAcross(keys, key, event.key === 'ArrowUp' ? -1 : 1);
      // Up from the first row: the tabs.
      if (next === undefined && event.key === 'ArrowUp') {
        event.preventDefault();
        this.#host.renderRoot.querySelector<HTMLButtonElement>('.tab[aria-selected="true"]')?.focus();
        return;
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.#back(this.#selection[1]);
      return;
    }
    if (next === undefined) return;
    event.preventDefault();
    next.focus();
  };

  #onTabKey = (event: KeyboardEvent): void => {
    const count = this.#tabs.length;
    const step = this.#along(event);
    let next: number;
    if (step !== 0) next = (this.#tab + step + count) % count;
    else if (event.key === 'Home' || event.key === 'End') next = event.key === 'Home' ? 0 : count - 1;
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.#host.renderRoot.querySelector<HTMLButtonElement>('.key')?.focus();
      return;
    } else if (event.key === 'ArrowUp' || event.key === 'Escape') {
      event.preventDefault();
      this.#back(this.#selection[1]);
      return;
    } else return;
    event.preventDefault();
    // A tab chosen is shown at once (automatic activation), and keeps the focus.
    this.#tab = next;
    this.#focusTab = true;
    this.#host.requestUpdate();
  };

  #choose(tab: number): void {
    if (tab === this.#tab) return;
    this.#tab = tab;
    this.#host.requestUpdate();
  }

  #back(caret: number): void {
    const input = this.#input;
    input?.focus();
    input?.setSelectionRange(caret, caret);
  }

  #press(key: PaletteKey): void {
    if (this.#disabled) return;
    const input = this.#input;
    const root = this.#host.renderRoot;
    // From a pointer the field kept the focus and its selection; from the keyboard, the selection it had.
    const focused = root instanceof ShadowRoot && input !== null && root.activeElement === input;
    const [from, to] = focused ? [input.selectionStart ?? 0, input.selectionEnd ?? 0] : this.#selection;
    const edit = press(key, this.#text, from, to);
    if (input !== null) input.value = edit.text;
    this.#set(edit.text);
    this.#selection = [edit.caret, edit.caret];
    this.#back(edit.caret);
  }

  /** A sign's button: its glyph, and its name for screen readers where the glyph does not say it. */
  #key(key: PaletteKey): TemplateResult {
    const glyph =
      key.id === 'fraction'
        ? html`<span class="key-frac" aria-hidden="true"><span>a</span><span></span><span>b</span></span>`
        : key.plain === true
          ? key.glyph
          : html`<span aria-hidden="true"
              >${glyphRuns(key.glyph).map((run) =>
                run.place === 'sup'
                  ? html`<sup>${run.text}</sup>`
                  : run.place === 'sub'
                    ? html`<sub>${run.text}</sub>`
                    : run.text,
              )}</span
            >`;
    return html`<button
      type="button"
      part="key"
      class="key"
      tabindex="-1"
      data-group=${ifDefined(key.group)}
      title=${ifDefined(key.group === undefined ? undefined : this.#t(`ui.element.${key.group}`))}
      @mousedown=${(event: Event) => event.preventDefault()}
      @click=${() => this.#press(key)}
      @keydown=${this.#onPaletteKey}
    >
      ${glyph}${key.plain === true ? nothing : html`<span class="astl-vh">${this.#t(`ui.key.${key.id}`)}</span>`}
    </button>`;
  }

  /** A solution: the formula drawn, its words for screen readers ("Correct answer: x² + 1"). */
  renderSolution(latex: string): TemplateResult {
    const formula = this.read(latex);
    const { lang, dir } = this.#host.ui;
    return html`<span class="solution" part="solution" id="solution"
      >${verdictIcon('correct')}<span class="astl-vh" lang=${lang} dir=${dir}
        >${this.#host.t('ui.solution', { answer: formulaText(formula) })}</span
      ><span aria-hidden="true">${this.#drawing(formula, 'solution')}</span></span
    >`;
  }

  /** A worked example: its formula written in, read as "Example: x² + 1". */
  renderExample(example: string): TemplateResult {
    const formula = this.read(example);
    const { lang, dir } = this.#host.ui;
    return html`<span class="gap" part="gap"
      ><span class="astl-vh" lang=${lang} dir=${dir}
        >${this.#host.t('example.label', { answer: formulaText(formula) })}</span
      ><span class="example" part="example" aria-hidden="true">${this.#drawing(formula, 'example')}</span></span
    >`;
  }

  render(view: FieldView): TemplateResult {
    this.#disabled = view.disabled;
    const host = this.#host;
    const { lang, dir } = host.ui;
    const typed = this.#text;
    const formula = typed.trim() === '' ? null : this.read(typed);
    const inline = this.#options.inline === true;
    const panel = (this.#open || inline) && !view.disabled;
    const tabs = [
      ...paletteOf(this.#notation, view.lang),
      ...(this.#options.extraTabs?.(this.#notation) ?? []),
    ];
    this.#tabs = tabs;
    const current = Math.min(this.#tab, tabs.length - 1);
    const tab = tabs[current] as PaletteTab;
    const root = host.renderRoot;
    const focused = panel || (root instanceof ShadowRoot && root.activeElement !== null);
    const drawn = !inline && formula !== null && (view.disabled || !focused);
    const preview =
      formula === null
        ? nothing
        : formula.problems.length > 0
          ? (this.#options.preview?.(typed, formula) ?? this.#drawing(formula, 'preview'))
          : this.#drawing(formula, 'preview');
    const describedBy = [formula === null ? '' : 'said', ...view.describedBy]
      .filter((id) => id !== '')
      .join(' ');
    const said = [
      formula === null ? '' : this.#t('ui.previewIs', { formula: formulaText(formula) }),
      formula !== null && formula.problems.length > 0 ? this.#t('ui.incomplete') : '',
      panel && !inline ? this.#t('ui.paletteHint') : '',
    ]
      .filter((text) => text !== '')
      .join(' ');
    return html`<span class=${inline ? 'gap inline' : 'gap'} part="gap" @focusin=${this.#onFocusIn} @focusout=${this.#onFocusOut}
      ><span class=${view.verdict === null ? 'field' : 'field verdict'}
        ><span
          class="control formula-box"
          data-verdict=${ifDefined(view.verdict ?? undefined)}
          ?data-drawn=${drawn}
          @click=${() => this.#input?.focus()}
          ><input
            part="input"
            class="formula-input"
            type="text"
            size=${view.size}
            maxlength=${MAX_LENGTH}
            lang=${ifDefined(view.lang || undefined)}
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            ?readonly=${view.disabled}
            aria-label=${view.label}
            aria-invalid=${view.verdict === 'incorrect' ? 'true' : nothing}
            aria-describedby=${ifDefined(describedBy || undefined)}
            .value=${live(typed)}
            @input=${this.#onInput}
            @keydown=${this.#onFieldKey}
            @select=${this.#keep}
            @keyup=${this.#keep}
            @blur=${this.#keep}
          /><span class="formula-shown" part="formula" aria-hidden="true"
            >${formula === null ? nothing : this.#drawing(formula, 'field')}</span
          ></span
        >${view.inField}</span
      >${view.afterField}<span class="astl-vh" id="said" lang=${lang} dir=${dir}>${said}</span
      ><div
        class=${['panel', tab.rows === undefined ? '' : 'wide', inline ? 'inline' : ''].filter(Boolean).join(' ')}
        part="panel"
        popover=${ifDefined(inline ? undefined : 'manual')}
        ?hidden=${!panel}
      >
        <div class="preview" part="preview" aria-hidden="true">
          <span class="preview-label" lang=${lang} dir=${dir}>${this.#t('ui.preview')}</span>${preview}
        </div>
        <div class="tabs" part="tabs" role="tablist" aria-label=${this.#t('ui.palette')} lang=${lang} dir=${dir}>
          ${tabs.map(
            (one, k) => html`<button
              type="button"
              role="tab"
              part="tab"
              class="tab"
              id=${`tab-${one.id}`}
              aria-selected=${k === current ? 'true' : 'false'}
              aria-controls="keys"
              tabindex="-1"
              @mousedown=${(event: Event) => event.preventDefault()}
              @click=${() => this.#choose(k)}
              @keydown=${this.#onTabKey}
            >
              ${this.#t(`ui.tab.${one.id}`)}
            </button>`,
          )}
        </div>
        <div
          class=${tab.rows === undefined ? 'palette' : 'palette table'}
          part="palette"
          id="keys"
          role="tabpanel"
          aria-labelledby=${`tab-${tab.id}`}
          lang=${lang}
          dir=${dir}
        >
          ${
            tab.rows === undefined
              ? (tab.keys ?? []).map((key) => this.#key(key))
              : tab.rows.map((row) =>
                  row.length === 0
                    ? html`<span class="table-break" aria-hidden="true"></span>`
                    : row.map((cell) =>
                        cell === null ? html`<span class="cell" aria-hidden="true"></span>` : this.#key(cell),
                      ),
                )
          }
        </div>
        ${
          tab.rows === undefined
            ? nothing
            : html`<ul class="legend" part="legend" aria-label=${this.#t('ui.legend')} lang=${lang} dir=${dir}>
                ${(Object.keys(ELEMENT_GROUPS) as ElementGroup[]).map(
                  (group) =>
                    html`<li><span class="swatch" data-group=${group} aria-hidden="true"></span>${this.#t(
                      `ui.group.${group}`,
                    )}</li>`,
                )}
              </ul>`
        }
      </div></span
    >`;
  }
}
