/**
 * Test datasets: hand-written views of component elements plus everything the state appliers and invariants
 * need (answers per verdict, the feedback a player would push, the solution). Test-only code, excluded from the
 * build. A matrix test can build the same `Dataset` shape from engine fixtures.
 */
import {
  type Answers,
  type Checker,
  type CheckRequest,
  type ElementFeedback,
  FLAG_SELECTED,
  type GradeResult,
  type GroupResult,
  type Reveal,
  type SlotVerdict,
  type Solution,
  type SubmitRequest,
  type Translate,
} from '@astl/core';
import { seededShuffle } from '../element/base.js';

export type VerdictState = 'correct' | 'incorrect' | 'partial' | 'empty';

export const VERDICT_STATES: readonly VerdictState[] = ['correct', 'incorrect', 'partial', 'empty'];

/** Answers that lead to one verdict, and the feedback a player pushes to the element for them. */
export interface VerdictCase {
  readonly answers: Answers;
  readonly feedback: ElementFeedback;
}

/** One component element of a dataset. */
export interface ElementCase {
  readonly tag: string;
  /** Opaque element id, also the id of its scoring group. */
  readonly id: string;
  /** Inline elements are numbered ("Luka 3"); block elements are not. */
  readonly inline: boolean;
  /** Slot ids in rendered (reading) order. */
  readonly slotIds: readonly string[];
  /** Answers that answer the element completely. */
  readonly answered: Answers;
  readonly verdicts: Readonly<Partial<Record<VerdictState, VerdictCase>>>;
  /** This element's part of a revealing submit. */
  readonly solution: Solution;
  /**
   * Visible text of each `[part~="solution"]` node while the solution shows, in order. Solutions only correct what
   * needs correcting: none on a correct gap, no mark on a correct pick that shows its "correct" verdict.
   */
  readonly solutionTexts: (t: Translate, shown: SolutionContext) => readonly string[];
  /** Labels the element must render in the UI locale (`number` = its position among inline elements). */
  readonly labels: (t: Translate, number: number) => readonly string[];
  /** Keys that change an answer once Tab has moved focus into the element (`userEvent.keyboard` syntax). */
  readonly editKeys: string;
  /** Progress units: one per slot (e.g. statements), else one for the whole element. */
  readonly unitsPerSlot?: boolean;
}

/** What an element shows besides its solution, which decides where solutions appear. */
export interface SolutionContext {
  readonly answers: Answers;
  readonly feedback: ElementFeedback | null;
}

export interface Dataset {
  readonly name: string;
  /** Content language and direction. */
  readonly lang: string;
  readonly dir: 'ltr' | 'rtl';
  /** Page content in view form (no answers). */
  readonly markup: string;
  /** The component elements of `markup`, in reading order. */
  readonly elements: readonly ElementCase[];
  /** Per-attempt seed the elements get, for UI shuffles. */
  readonly seed: string | null;
}

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

/** A deterministic opaque id (`k` + 16 base32 characters) for a name. */
export function opaqueId(name: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < name.length; i++) {
    h1 = Math.imul(h1 ^ name.charCodeAt(i), 0x01000193);
    h2 = Math.imul(h2 ^ name.charCodeAt(i), 0x85ebca6b);
  }
  let out = 'k';
  for (let i = 0; i < 16; i++) {
    const h = i < 8 ? h1 >>> (i * 4) : h2 >>> ((i - 8) * 4);
    out += BASE32[(h ^ (i * 7)) & 31];
  }
  return out;
}

const escapeAttribute = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Gaps

export interface GapSpec {
  readonly answer: string;
  /** A wrong answer. Default `xyz`. */
  readonly wrong?: string;
  /** The solution as revealed (e.g. `0.5` for a number gap answered `0,5`). Default: `answer`. */
  readonly solution?: string;
  readonly type?: 'text' | 'number';
  readonly size?: number;
  /** A presentation variant (`resizable`); default none. */
  readonly variant?: string;
  /** `variant="boxes"`: the runs of boxes the engine writes (`6 3`). */
  readonly boxes?: string;
  /** The keys the edited state types. Default `x`; a gap whose boxes the answer fills takes `{Backspace}`. */
  readonly editKeys?: string;
}

/** A dataset of gaps: each `{{gap}}` in `markup` becomes the next gap of `gaps`. */
export function gapDataset(
  name: string,
  options: {
    readonly markup: string;
    readonly gaps: readonly GapSpec[];
    readonly lang?: string;
  },
): Dataset {
  const elements: ElementCase[] = [];
  let index = 0;
  const markup = options.markup.replace(/\{\{gap\}\}/g, () => {
    const spec = options.gaps[index];
    if (spec === undefined) throw new Error(`${name}: more {{gap}} placeholders than gaps`);
    const id = opaqueId(`${name}/gap/${index++}`);
    const solution = spec.solution ?? spec.answer;
    const slot = (verdict: SlotVerdict): ElementFeedback => ({ slots: { [id]: verdict }, group: verdict });
    elements.push({
      tag: 'astl-gap',
      id,
      inline: true,
      slotIds: [id],
      answered: { [id]: spec.answer },
      verdicts: {
        correct: { answers: { [id]: spec.answer }, feedback: slot('correct') },
        incorrect: { answers: { [id]: spec.wrong ?? 'xyz' }, feedback: slot('incorrect') },
        empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
      },
      solution: { [id]: solution },
      solutionTexts: (_t, shown) =>
        (shown.feedback?.slots[id] ?? shown.feedback?.group) === 'correct' ? [] : [solution],
      labels: (t, number) => [number > 0 ? t('ui.label', { n: number }) : t('ui.labelPlain')],
      editKeys: spec.editKeys ?? 'x',
    });
    const type = spec.type === 'number' ? ' type="number"' : '';
    const variant = spec.variant === undefined ? '' : ` variant="${spec.variant}"`;
    const size = spec.size === undefined ? '' : ` size="${spec.size}"`;
    const boxes = spec.boxes === undefined ? '' : ` boxes="${spec.boxes}"`;
    return `<astl-gap id="${id}" v="1"${type}${variant}${size}${boxes}></astl-gap>`;
  });
  if (index !== options.gaps.length)
    throw new Error(`${name}: ${options.gaps.length - index} gaps without a placeholder`);
  return { name, lang: options.lang ?? 'pl', dir: 'ltr', markup, elements, seed: null };
}

// Choices

export interface ChoiceSpec {
  /** Prompt markup; null = no prompt. */
  readonly prompt: string | null;
  readonly options: readonly { readonly html: string; readonly correct?: boolean }[];
  readonly multiple?: boolean;
  readonly shuffle?: boolean;
  /** `proportional` (the `per-option` mode) gives per-option verdicts and `partial`; default `all-correct`. */
  readonly rule?: 'all-correct' | 'proportional';
  /** A presentation variant (`cards`); default none. */
  readonly variant?: string;
}

export function choiceDataset(
  name: string,
  options: {
    readonly choices: readonly ChoiceSpec[];
    readonly lang?: string;
    readonly seed?: string | null;
  },
): Dataset {
  const seed = options.seed ?? null;
  const elements: ElementCase[] = [];
  const blocks = options.choices.map((spec, c) => {
    const id = opaqueId(`${name}/choice/${c}`);
    const optionIds = spec.options.map((_, o) => opaqueId(`${name}/choice/${c}/option/${o}`));
    const rendered = spec.shuffle && seed !== null ? seededShuffle(optionIds, `${seed}:${id}`) : optionIds;
    const isCorrect = (optionId: string) => spec.options[optionIds.indexOf(optionId)]?.correct === true;
    const correct = rendered.filter(isCorrect);
    const wrong = rendered.filter((o) => !isCorrect(o));
    const [firstCorrect, firstWrong] = [correct[0], wrong[0]];
    if (firstCorrect === undefined || firstWrong === undefined)
      throw new Error(`${name}: needs right and wrong options`);
    const mark = (t: Translate) => t('ui.solutionMark');
    if (spec.multiple) {
      const flags = (ids: readonly string[]) => Object.fromEntries(ids.map((o) => [o, FLAG_SELECTED]));
      const proportional = spec.rule === 'proportional';
      // Proportional groups show selected flags; all-correct groups with several slots show only the group verdict
      // until they are right, then every selected flag is right.
      const verdictCase = (ids: readonly string[], group: ElementFeedback['group']): VerdictCase => ({
        answers: flags(ids),
        feedback: {
          slots:
            proportional || group === 'correct'
              ? Object.fromEntries(ids.map((o) => [o, isCorrect(o) ? 'correct' : 'incorrect'] as const))
              : {},
          group,
        },
      });
      elements.push({
        tag: 'astl-choice',
        id,
        inline: false,
        slotIds: rendered,
        answered: flags(correct),
        verdicts: {
          correct: verdictCase(correct, 'correct'),
          incorrect: verdictCase([firstWrong], 'incorrect'),
          ...(proportional ? { partial: verdictCase([firstCorrect, firstWrong], 'partial') } : {}),
          empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
        },
        solution: flags(correct),
        solutionTexts: (t, shown) =>
          correct
            .filter((o) => !(shown.answers[o] === FLAG_SELECTED && shown.feedback?.slots[o] === 'correct'))
            .map(() => mark(t)),
        labels: (t) => [t('ui.multiple')],
        editKeys: ' ',
      });
    } else {
      const slot = (answer: string, verdict: SlotVerdict): VerdictCase => ({
        answers: { [id]: answer },
        feedback: { slots: { [id]: verdict }, group: verdict },
      });
      elements.push({
        tag: 'astl-choice',
        id,
        inline: false,
        slotIds: [id],
        answered: { [id]: firstCorrect },
        verdicts: {
          correct: slot(firstCorrect, 'correct'),
          incorrect: slot(firstWrong, 'incorrect'),
          empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
        },
        solution: { [id]: firstCorrect },
        solutionTexts: (t, shown) => (shown.feedback?.slots[id] === 'correct' ? [] : [mark(t)]),
        labels: (t) => [t('ui.single')],
        editKeys: '{ArrowDown}',
      });
    }
    const variant = spec.variant === undefined ? '' : ` variant="${spec.variant}"`;
    const attributes = `${spec.multiple ? ' multiple' : ''}${variant}${spec.shuffle ? ' shuffle' : ''}`;
    const prompt = spec.prompt === null ? '' : `<astl-prompt>${spec.prompt}</astl-prompt>`;
    const items = spec.options.map(
      (option, o) => `<astl-option id="${optionIds[o]}">${option.html}</astl-option>`,
    );
    return `<astl-choice id="${id}" v="1"${attributes}>${prompt}${items.join('')}</astl-choice>`;
  });
  return {
    name,
    lang: options.lang ?? 'pl',
    dir: 'ltr',
    markup: blocks.join('\n'),
    elements,
    seed,
  };
}

// The built-in datasets

const LONG = [
  'Wydra europejska to drapieżny ssak z rodziny łasicowatych, który świetnie pływa, nurkuje i poluje głównie na ryby, a jej gęste futro chroni ją przed zimną wodą przez cały rok w rzekach i jeziorach.',
  'Pstrąg potokowy to ryba z rodziny łososiowatych, która lubi czyste, zimne i dobrze natlenione wody górskich potoków, a na zimę nie zasypia i dalej żeruje między kamieniami na dnie strumieni.',
  'Kret europejski to niewielki ssak owadożerny, który prawie całe życie spędza pod ziemią, kopiąc długie korytarze silnymi łapami, a wzrok ma słaby, za to doskonale wyczuwa drgania gleby wokół siebie.',
];

const ten = Array.from({ length: 10 }, (_, i) => i + 1);

export const GAP_DATASETS: readonly Dataset[] = [
  gapDataset('text', {
    markup: '<p>Lis to {{gap}}.</p>',
    gaps: [{ answer: 'ssak', wrong: 'ryba', size: 8 }],
  }),
  gapDataset('number', {
    markup: '<p>Połowa to {{gap}}.</p>',
    gaps: [{ answer: '0,5', solution: '0.5', wrong: '2', type: 'number', size: 4 }],
  }),
  gapDataset('size 4', {
    markup: '<p>Pies ma {{gap}} nogi.</p>',
    gaps: [{ answer: '4', wrong: '3', size: 4 }],
  }),
  gapDataset('size 40', {
    markup: '<p>Bardzo długie słowo: {{gap}}.</p>',
    gaps: [{ answer: 'konstantynopolitańczykowianeczka', wrong: 'dziewięćdziesięciokilkuletni', size: 40 }],
  }),
  gapDataset('inside h2', {
    markup: '<h2>Stolica Polski to {{gap}}</h2>',
    gaps: [{ answer: 'Warszawa', size: 12 }],
  }),
  gapDataset('inside li', {
    markup: '<ul><li>Pies {{gap}}.</li><li>Kot {{gap}}.</li></ul>',
    gaps: [
      { answer: 'szczeka', size: 8 },
      { answer: 'miauczy', size: 8 },
    ],
  }),
  gapDataset('inside strong', {
    markup: '<p><strong>Woda wrze w {{gap}} stopniach.</strong></p>',
    gaps: [{ answer: '100', wrong: '90', type: 'number', size: 4 }],
  }),
  gapDataset('sentence start', {
    markup: '<p>{{gap}} to stolica Francji.</p>',
    gaps: [{ answer: 'Paryż', size: 8 }],
  }),
  gapDataset('sentence end', {
    markup: '<p>Stolica Niemiec to {{gap}}</p>',
    gaps: [{ answer: 'Berlin', size: 8 }],
  }),
  gapDataset('ten in one paragraph', {
    markup: `<p>${ten.map((n) => `${n} + ${n} = {{gap}}`).join(', ')}.</p>`,
    gaps: ten.map((n) => ({
      answer: String(2 * n),
      wrong: String(2 * n + 1),
      type: 'number' as const,
      size: 4,
    })),
  }),
  gapDataset('Cyrillic', {
    lang: 'uk',
    markup: '<p>Столиця України це {{gap}}.</p>',
    gaps: [{ answer: 'Київ', wrong: 'Львів', size: 8 }],
  }),
  gapDataset('resizable', {
    markup: '<p>Kto rano wstaje, {{gap}}.</p>',
    gaps: [{ answer: 'temu Pan Bóg daje', wrong: 'ten się nie wyśpi', size: 8, variant: 'resizable' }],
  }),
  gapDataset('boxes', {
    markup: '<p>Najbliżej Słońca krąży {{gap}}.</p>',
    gaps: [
      { answer: 'Merkury', wrong: 'Mars', size: 8, variant: 'boxes', boxes: '7', editKeys: '{Backspace}' },
    ],
  }),
  gapDataset('boxes in runs', {
    markup: '<p>Na północnym niebie świeci {{gap}}.</p>',
    gaps: [
      {
        answer: 'Wielki Wóz',
        wrong: 'Duży Wóz',
        size: 12,
        variant: 'boxes',
        boxes: '6 3',
        editKeys: '{Backspace}',
      },
    ],
  }),
  gapDataset('boxes, a number', {
    markup: '<p>W nocy było {{gap}} °C.</p>',
    gaps: [
      {
        answer: '-3,5',
        wrong: '2',
        type: 'number',
        size: 4,
        variant: 'boxes',
        boxes: '4',
        editKeys: '{Backspace}',
      },
    ],
  }),
  gapDataset('boxes, too long for a phone', {
    markup: '<p>Dawna nazwa Stambułu to {{gap}}.</p>',
    gaps: [
      {
        answer: 'Konstantynopol',
        wrong: 'Bizancjum',
        size: 20,
        variant: 'boxes',
        boxes: '14',
        editKeys: '{Backspace}',
      },
    ],
  }),
];

const ANIMALS = [
  { html: 'Wydra', correct: true },
  { html: 'Pstrąg' },
  { html: 'Kret', correct: true },
  { html: 'Szczupak' },
  { html: 'Jeż', correct: true },
];

export const CHOICE_DATASETS: readonly Dataset[] = [
  choiceDataset('single', {
    choices: [
      {
        prompt: 'Które zwierzę jest ssakiem?',
        options: [{ html: 'Pstrąg' }, { html: 'Kret', correct: true }, { html: 'Szczupak' }],
      },
    ],
  }),
  choiceDataset('multiple', {
    choices: [{ prompt: 'Które zwierzęta są ssakami?', multiple: true, options: ANIMALS.slice(0, 3) }],
  }),
  choiceDataset('two options', {
    choices: [
      { prompt: 'Czy wieloryb jest rybą?', options: [{ html: 'Tak' }, { html: 'Nie', correct: true }] },
    ],
  }),
  choiceDataset('twelve options', {
    choices: [
      {
        prompt: 'Które liczby są parzyste?',
        multiple: true,
        options: Array.from({ length: 12 }, (_, i) => ({ html: String(i + 1), correct: (i + 1) % 2 === 0 })),
      },
    ],
  }),
  choiceDataset('long option texts', {
    choices: [
      {
        prompt: 'Które zdanie opisuje rybę?',
        options: [{ html: LONG[0] ?? '' }, { html: LONG[1] ?? '', correct: true }, { html: LONG[2] ?? '' }],
      },
    ],
  }),
  choiceDataset('inline formatting and lang spans', {
    choices: [
      {
        prompt:
          'Jak jest <em>kot</em> po <span lang="en">English</span>? <strong>Uwaga</strong> na <code>wielkość</code>.',
        options: [
          { html: '<span lang="en">cat</span>', correct: true },
          { html: '<span lang="en"><strong>dog</strong></span>' },
          { html: '<span lang="de">Katze</span> (<em>po niemiecku</em>)' },
        ],
      },
    ],
  }),
  choiceDataset('no prompt', {
    choices: [
      {
        prompt: null,
        options: [{ html: 'Ziemia krąży wokół Słońca', correct: true }, { html: 'Słońce krąży wokół Ziemi' }],
      },
    ],
  }),
  choiceDataset('shuffle, seed A', {
    seed: 'seed-a',
    choices: [{ prompt: 'Które zwierzęta są ssakami?', multiple: true, shuffle: true, options: ANIMALS }],
  }),
  choiceDataset('shuffle, seed B', {
    seed: 'seed-b',
    choices: [{ prompt: 'Które zwierzęta są ssakami?', multiple: true, shuffle: true, options: ANIMALS }],
  }),
  choiceDataset('per-option scoring', {
    choices: [
      { prompt: 'Zaznacz ssaki.', multiple: true, rule: 'proportional', options: ANIMALS.slice(0, 4) },
    ],
  }),
  choiceDataset('Cyrillic', {
    lang: 'uk',
    choices: [
      {
        prompt: 'Яка тварина є ссавцем?',
        options: [{ html: 'Форель' }, { html: 'Кріт', correct: true }, { html: 'Щука' }],
      },
    ],
  }),
  choiceDataset('cards', {
    choices: [{ prompt: 'Które zwierzę jest ssakiem?', variant: 'cards', options: ANIMALS.slice(1, 4) }],
  }),
  choiceDataset('cards, multiple, long option texts', {
    choices: [
      {
        prompt: 'Które zdania opisują ssaki?',
        multiple: true,
        variant: 'cards',
        options: [
          { html: LONG[0] ?? '', correct: true },
          { html: LONG[1] ?? '' },
          { html: LONG[2] ?? '', correct: true },
        ],
      },
    ],
  }),
];

// Views and grading

export interface CombinedView {
  readonly view: string;
  /** Datasets per page, in page order. */
  readonly pages: readonly (readonly Dataset[])[];
  readonly pageIds: readonly string[];
  /** Every element of every page, in reading order. */
  readonly elements: readonly ElementCase[];
}

/** A view with `perPage` datasets per page. All datasets must share the content language. Odd pages get labels. */
export function combine(
  datasets: readonly Dataset[],
  options: { readonly perPage?: number } = {},
): CombinedView {
  const first = datasets[0];
  if (first === undefined) throw new Error('combine: no datasets');
  if (datasets.some((d) => d.lang !== first.lang)) throw new Error('combine: datasets differ in language');
  const perPage = options.perPage ?? 1;
  const pages: Dataset[][] = [];
  for (let i = 0; i < datasets.length; i += perPage) pages.push(datasets.slice(i, i + perPage));
  const pageIds = pages.map((_, i) => opaqueId(`page/${first.lang}/${i}`));
  const body = pages
    .map((page, i) => {
      const label = i % 2 === 0 ? ` label="${escapeAttribute(page.map((d) => d.name).join(', '))}"` : '';
      return `<astl-page id="${pageIds[i]}"${label}>${page.map((d) => d.markup).join('\n')}</astl-page>`;
    })
    .join('\n');
  return {
    view: `<astl-doc format="1" lang="${first.lang}" dir="${first.dir}">${body}</astl-doc>`,
    pages,
    pageIds,
    elements: datasets.flatMap((d) => d.elements),
  };
}

const same = (a: Answers, b: Answers) => {
  const keys = Object.keys(a).filter((k) => a[k] !== '');
  const other = Object.keys(b).filter((k) => b[k] !== '');
  return keys.length === other.length && keys.every((k) => a[k] === b[k]);
};

/** The feedback a dataset defines for an element's current answers (by lookup; unknown answers grade incorrect). */
export function feedbackFor(element: ElementCase, answers: Answers): ElementFeedback {
  const own = Object.fromEntries(element.slotIds.flatMap((id) => (answers[id] ? [[id, answers[id]]] : [])));
  for (const state of VERDICT_STATES) {
    const verdict = element.verdicts[state];
    if (verdict && same(verdict.answers, own)) return verdict.feedback;
  }
  return Object.keys(own).length === 0
    ? { slots: {}, group: 'empty' }
    : { slots: {}, group: same(own, element.answered) ? 'correct' : 'incorrect' };
}

/** Grades answers by looking them up in the datasets' verdict cases, like a server would. */
export function gradeByDataset(elements: readonly ElementCase[], answers: Answers): GradeResult {
  const groups: GroupResult[] = [];
  const slots: Record<string, SlotVerdict> = {};
  for (const element of elements) {
    const feedback = feedbackFor(element, answers);
    Object.assign(slots, feedback.slots);
    const verdict = feedback.group ?? 'empty';
    const score = verdict === 'correct' ? 1 : verdict === 'partial' ? 0.5 : 0;
    groups.push({ id: element.id, verdict, score, max: 1 });
  }
  const count = (verdict: GroupResult['verdict']) => groups.filter((g) => g.verdict === verdict).length;
  const score = groups.reduce((sum, g) => sum + g.score, 0);
  return {
    score,
    max: groups.length,
    correct: groups.every((g) => g.verdict === 'correct'),
    slots,
    groups,
    pages: {},
    counts: {
      correct: count('correct'),
      partial: count('partial'),
      incorrect: count('incorrect'),
      empty: count('empty'),
      total: groups.length,
    },
  };
}

export interface RecordingChecker extends Checker {
  readonly checks: CheckRequest[];
  readonly submits: SubmitRequest[];
}

/** A checker over datasets: grades by lookup and reveals the datasets' solutions on submit. */
export function datasetChecker(
  elements: readonly ElementCase[],
  reveal: Reveal = 'answers',
): RecordingChecker {
  const checks: CheckRequest[] = [];
  const submits: SubmitRequest[] = [];
  return {
    checks,
    submits,
    async check(request) {
      checks.push(request);
      return { result: gradeByDataset(elements, request.answers), checksLeft: null };
    },
    async submit(request) {
      submits.push(request);
      const result = gradeByDataset(elements, request.answers);
      return {
        result: reveal === 'nothing' ? null : result,
        solution: reveal === 'answers' ? Object.assign({}, ...elements.map((e) => e.solution)) : null,
        passed: reveal === 'nothing' ? null : result.score >= result.max / 2,
        submittedAt: '2026-10-29T08:00:00.000Z',
      };
    },
  };
}
