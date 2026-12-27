/**
 * The fixture matrix driver of `<astl-long-answer>` (see testing/driver.ts): one text area, typed into; with `tools`
 * an editor between two rows of buttons, where plain lines are typed and marks, lists, formulas and drawings are set. Its
 * answer is optional (never counted as empty) and gets no verdict and no solution; the counter and the hint follow it. A worked
 * example (`example`) shows its answer in the box, by hand, and is no stop. Test-only.
 */
import { icuFormatter, MAX_OPEN_ANSWER_LENGTH } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';
import { readWriting, type WritingLine, writeWriting } from '@astl/core/writing';
import controlsEn from '../../../../player/src/messages/controls/en.json' with { type: 'json' };
import controlsPl from '../../../../player/src/messages/controls/pl.json' with { type: 'json' };
import {
  type Check,
  type ComponentDriver,
  type ExampleShown,
  exampleExpected,
  exampleOf,
  exampleShown,
  type Step,
  shownChildren,
  text,
} from '../../testing/driver.js';
import { longAnswerManifest } from '../manifest.js';
import writingEn from '../messages/writing/en.json' with { type: 'json' };
import writingPl from '../messages/writing/pl.json' with { type: 'json' };

/** The editor's own words and its controls': they come with it, not with the element. */
const en = { ...writingEn, ...controlsEn };
const pl = { ...writingPl, ...controlsPl };

interface Model {
  readonly rows: number;
  readonly min: number;
  /** The words the author asks for; 0 for none. */
  readonly words: number;
  /** The box's maxlength: the author's maximum, else the open slot's. */
  readonly max: number;
  readonly placeholder: string;
  /** What the text can be formatted with; none for plain text. */
  readonly tools: readonly string[];
  /** A worked example's answer; null for a question. */
  readonly example: string | null;
}

interface Shown {
  readonly value: string;
  readonly locked: boolean;
  readonly counter: string;
  readonly hint: string | null;
}

/** A formatted answer as it is shown. */
interface ShownText {
  /**
   * Of each line: whether it is a paragraph or an item, its text (a formula as □), and the pieces with each mark; of a
   * drawing, how many things it says are on it.
   */
  readonly lines: readonly (readonly string[])[];
  readonly locked: boolean;
  /**
   * How many words it says there are, and whether it says that is enough; null where it says neither: a worked example,
   * and an answer handed in with nothing written.
   */
  readonly count: readonly [words: number, enough: boolean] | null;
  /** What screen readers hear before a worked example. */
  readonly said: string;
}

const MARKS = { bold: 'strong', italic: 'em', underline: 'u' } as const;
const marks = Object.entries(MARKS) as [keyof typeof MARKS, string][];

const rootOf = (element: Element): ShadowRoot => element.shadowRoot as ShadowRoot;
const boxOf = (element: Element): HTMLTextAreaElement =>
  element.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;
/** The text of a formatted answer, to write in or only to read. */
const textOf = (element: Element): HTMLElement => rootOf(element).querySelector('.text') as HTMLElement;
const number = (value: string | undefined, fallback: number) =>
  value === undefined ? fallback : Number(value);
const wordsOf = (value: string): number =>
  value.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

const lineShown = (line: Element): string[] => {
  if (line.matches('.drawn')) {
    const picture = line.querySelector('[role="img"]:has(> svg)');
    return ['drawing', /\d+/.exec(picture?.ariaLabel ?? '')?.[0] ?? 'no picture'];
  }
  const copy = line.cloneNode(true) as Element;
  for (const math of copy.querySelectorAll('math')) math.replaceWith('□');
  const pieces = (tag: string) => [...copy.querySelectorAll(tag)].map((el) => el.textContent).join('');
  // An empty line is as high as the others: by a space, or by a break of the editor's own.
  const shown = copy.textContent === '\u00A0' ? '' : copy.textContent;
  return [line.closest('ul, ol')?.localName ?? 'p', shown, ...marks.map(([, tag]) => pieces(tag))];
};

const lineExpected = ({ list, parts, drawing }: WritingLine): string[] =>
  drawing !== undefined
    ? ['drawing', String(readDrawing(drawing)?.length)]
    : [
        list === undefined ? 'p' : list === 'bullets' ? 'ul' : 'ol',
        parts.map((part) => ('latex' in part ? '□' : part.text)).join(''),
        ...marks.map(([mark]) =>
          parts.map((part) => ('text' in part && part[mark] === true ? part.text : '')).join(''),
        ),
      ];

const linesShown = (box: Element): readonly string[][] => {
  const lines = [...box.querySelectorAll('p, li, .drawn')]
    .filter((line) => line.querySelector('p') === null)
    .map(lineShown);
  // What an editor has for the caret alone: the line it begins with, those before, after and between drawings.
  const room = (line: readonly string[], i: number): boolean =>
    line.join('') === 'p' &&
    [lines[i - 1], lines[i + 1]].every((beside) => (beside?.[0] ?? 'drawing') === 'drawing');
  return lines.filter((line, i) => !room(line, i));
};

/** The lines of an answer typed as it stands; null for one with marks, lists, formulas or drawings, or another form. */
function typed(value: string): readonly string[] | null {
  const lines = readWriting(value);
  const plain = lines.every(
    ({ list, parts, drawing }) =>
      list === undefined &&
      drawing === undefined &&
      parts.every((part) => 'text' in part && marks.every(([mark]) => part[mark] !== true)),
  );
  return plain && writeWriting(lines) === value
    ? lines.map(({ parts }) => parts.map((part) => ('text' in part ? part.text : '')).join(''))
    : null;
}

/** Input: the lines to type; the only one of a text area may have breaks in it. */
export const driver: ComponentDriver<Model, readonly string[]> = {
  tag: longAnswerManifest.tag,
  model: (element) => ({
    // `lines` (paper) takes the place of `rows`.
    rows: number(element.attrs.lines ?? element.attrs.rows, 5),
    min: number(element.attrs.minlength, 0),
    words: number(element.attrs.minwords, 0),
    max: number(element.attrs.maxlength, MAX_OPEN_ANSWER_LENGTH),
    placeholder: element.attrs.placeholder ?? '',
    tools: (element.attrs.tools ?? '').split(' ').filter((tool) => tool !== ''),
    example: exampleOf(element),
  }),
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    const sent = { [component.id]: value };
    // Typing stops at the box's maxlength, and one row takes no line break: such answers can only be set.
    const lines =
      component.tools.length > 0
        ? typed(value)
        : value.length <= component.max && (component.rows > 1 || !/[\r\n]/.test(value))
          ? [value]
          : null;
    return lines === null
      ? { input: null, programmatic: sent, rejected: [], sent }
      : { input: lines, programmatic: {}, rejected: [], sent };
  },
  emptyUnits: () => 0,
  // One stop for each row of the editor's buttons, and the text between them.
  stops: (element, component) =>
    component.example !== null
      ? []
      : component.tools.length === 0
        ? [boxOf(element)]
        : [...rootOf(element).querySelectorAll<HTMLElement>('.board [tabindex="0"]')],
  answer(element, component, input) {
    const steps = (input ?? []).flatMap((line, i): Step[] => [
      ...(i === 0 ? [] : (['Enter'] as const)),
      ...(line === '' ? [] : [{ text: line }]),
    ]);
    return driver
      .stops(element, component)
      .flatMap((stop): Step[] => ['Tab', ...(stop.matches('textarea, .text') ? steps : [])]);
  },
  edit(element, component) {
    if (component.tools.length > 0) return { focus: textOf(element), steps: [{ text: 'x' }] };
    const box = boxOf(element);
    return { focus: box, steps: [box.value.length >= component.max ? 'Backspace' : { text: 'x' }] };
  },
  read(element, component): Shown | ShownText | ExampleShown {
    const root = rootOf(element);
    if (component.tools.length > 0) {
      const counter = root.querySelector('[part~="counter"]');
      return {
        lines: linesShown(textOf(element)),
        locked: root.querySelector('[role="textbox"]') === null,
        count:
          counter === null
            ? null
            : [Number(/\d+/.exec(text(counter))?.[0] ?? 0), counter.querySelector('svg') !== null],
        said: component.example === null ? '' : text(root.querySelector('.astl-vh')),
      };
    }
    if (component.example !== null) return exampleShown(root);
    const hint = root.querySelector('[part~="hint"]');
    return {
      value: boxOf(element).value,
      locked: boxOf(element).readOnly,
      counter: text(root.querySelector('[part~="counter"]')),
      hint: hint === null ? null : text(hint),
    };
  },
  expected(component, state, t): Shown | ShownText | ExampleShown {
    const { max, min, words, tools, example } = component;
    const value = example ?? state.answers[component.id] ?? '';
    if (tools.length > 0) {
      const lines = readWriting(value).map(lineExpected);
      const count = wordsOf(lines.map(([kind, shown = '']) => (kind === 'drawing' ? '' : shown)).join('\n'));
      return {
        lines,
        locked: state.disabled || example !== null,
        count:
          example !== null || (state.disabled && count + words === 0)
            ? null
            : [count, words > 0 && count >= words],
        said: example === null ? '' : t('example.label', { answer: '' }).trim(),
      };
    }
    if (example !== null) return exampleExpected(example, t);
    const more = min - value.length;
    const moreWords = words - wordsOf(value);
    return {
      value,
      locked: state.disabled,
      counter: value.length >= max ? t('ui.full', { max }) : t('ui.count', { count: value.length, max }),
      hint: state.disabled
        ? null
        : moreWords > 0
          ? t('ui.more.words', { count: moreWords })
          : more > 0
            ? t('ui.more', { count: more })
            : null,
    };
  },
  texts(element, component, t, locale) {
    const box = boxOf(element);
    const { example, min, words, max, rows, placeholder } = component;
    if (component.tools.length > 0) return formattedTexts(element, component, locale);
    if (example !== null) {
      const shown = element.shadowRoot?.querySelector<HTMLElement>('[part~="example"]');
      return [
        ...shownChildren(element, 'astl-prompt'),
        ['no box', box ?? null, null],
        ['example rows', shown?.dataset.rows, String(rows)],
      ];
    }
    const label = box.labels?.[0];
    return [
      [
        'label shows the prompt',
        label?.querySelector('slot')?.assignedElements()[0]?.localName,
        'astl-prompt',
      ],
      ...shownChildren(element, 'astl-prompt'),
      ['described by', box.getAttribute('aria-describedby'), min + words > 0 ? 'counter hint' : 'counter'],
      ['rows', box.rows, rows],
      ['maxlength', box.maxLength, max],
      ['placeholder', box.placeholder, placeholder],
      [
        'counter',
        text(element.shadowRoot?.querySelector('[part~="counter"]')),
        t('ui.count', { count: 0, max }),
      ],
    ];
  },
  contentControls: (element) => [boxOf(element) ?? textOf(element)].filter(Boolean),
  overlap: (shadow) => [
    [
      ['prompt', shadow.querySelector('[part~="prompt"]')],
      ['input', shadow.querySelector('textarea')],
      ['hint', shadow.querySelector('[part~="hint"]')],
      ['counter', shadow.querySelector('[part~="counter"]')],
    ],
    [
      ['prompt', shadow.querySelector('[part~="prompt"]')],
      ['tools', shadow.querySelector('[data-row="tools"]')],
      ['text', shadow.querySelector('.page')],
      ['counter', shadow.querySelector('.foot [part~="counter"]')],
      ['whole window', shadow.querySelector('[data-row="window"]')],
    ],
  ],
};

/** The words of the editor, or of a worked example's text. */
function formattedTexts(element: Element, component: Model, locale: string): Check[] {
  const root = rootOf(element);
  const words = locale === 'pl' ? pl : en;
  const say = (key: keyof typeof en, params: Record<string, number>) =>
    icuFormatter.format(words[key], params, locale);
  const box = textOf(element);
  const named = box.closest('[aria-labelledby]');
  const { example, tools, rows, placeholder } = component;
  const shared: Check[] = [
    ...shownChildren(element, 'astl-prompt'),
    [
      'the text is named by the question',
      root
        .getElementById(named?.getAttribute('aria-labelledby') ?? '')
        ?.querySelector('slot')
        ?.assignedElements()[0]?.localName,
      'astl-prompt',
    ],
    ['rows', getComputedStyle(box).getPropertyValue('--rows'), String(rows)],
  ];
  if (example !== null) return shared;
  const bar = root.querySelector('[data-row="tools"]') as HTMLElement;
  const names = [...bar.querySelectorAll<HTMLElement>('.tool')].map((tool) => tool.ariaLabel);
  // What the keys do too is not in a narrow bar, sooner where it has the pen as well.
  const draws = tools.includes('draw');
  const spared = [
    ...(draws ? [words['writing.italic']] : []),
    words['writing.underline'],
    words['writing.numbers'],
    words['controls.redo'],
  ];
  const all = [
    ...(tools.includes('format')
      ? (['bold', 'italic', 'underline', 'bullets', 'numbers'] as const).map(
          (name) => words[`writing.${name}`],
        )
      : []),
    ...(tools.includes('formula') ? [words['writing.formula']] : []),
    ...(draws ? [words['writing.draw']] : []),
    words['controls.undo'],
    words['controls.redo'],
  ];
  return [
    ...shared,
    [
      'tools',
      names,
      all.filter(
        (name) => bar.clientWidth >= (draws ? 466 : 420) || !spared.includes(name) || names.includes(name),
      ),
    ],
    ['described by', box.getAttribute('aria-describedby'), 'count'],
    ['placeholder', box.ariaPlaceholder, placeholder === '' ? words['writing.hint'] : placeholder],
    [
      'counter',
      text(root.querySelector('[part~="counter"]')),
      component.words === 0 ? '' : say('writing.words.of', { count: 0, least: component.words }),
    ],
    [
      'the button of the whole window',
      text(root.querySelector('[data-row="window"]')),
      words['controls.window'],
    ],
  ];
}
