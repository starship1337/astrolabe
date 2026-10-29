import {
  type Answers,
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type GroupVerdict,
  type MessageCatalog,
  PlayerEvent,
} from '@astrolabe/core';
import { playerMessages } from '@astrolabe/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  type Dataset,
  describeElementMatrix,
  type ElementCase,
  installTokens,
  mountDataset,
  opaqueId,
  settle,
  type VerdictCase,
} from '../../../player/src/testing/index.js';
import { TrueFalseElement, trueFalseElement } from './element.js';
import { trueFalseManifest } from './manifest.js';
import { trueFalseMessages } from './messages.js';

// Datasets: hand-written views (what the compiler would produce) with everything the state appliers and invariants
// of the player's test kit need. The compiled fixtures run in the component matrix and e2e.

type Value = 'true' | 'false';

interface BlockSpec {
  /** Prompt markup; null = no prompt. */
  readonly prompt: string | null;
  readonly statements: readonly { readonly html: string; readonly answer: Value }[];
  /** `proportional` (the `per-statement` mode) gives a verdict per statement and `partial`. */
  readonly rule?: 'all-correct' | 'proportional';
}

const flip = (value: Value): Value => (value === 'true' ? 'false' : 'true');

function trueFalseDataset(
  name: string,
  options: { readonly blocks: readonly BlockSpec[]; readonly lang?: string; readonly dir?: 'ltr' | 'rtl' },
): Dataset {
  const elements: ElementCase[] = [];
  const blocks = options.blocks.map((spec, b) => {
    const id = opaqueId(`${name}/true-false/${b}`);
    const ids = spec.statements.map((_, s) => opaqueId(`${name}/true-false/${b}/statement/${s}`));
    const right: Record<string, Value> = {};
    ids.forEach((sid, s) => {
      right[sid] = spec.statements[s]?.answer ?? 'true';
    });
    const wrong = Object.fromEntries(ids.map((sid) => [sid, flip(right[sid] ?? 'true')]));
    // All-or-nothing groups with several slots show only the block verdict; one statement shows its own too.
    const perStatement = spec.rule === 'proportional' || ids.length === 1;
    const verdictCase = (answers: Readonly<Record<string, Value>>, group: GroupVerdict): VerdictCase => ({
      answers,
      feedback: {
        slots: perStatement
          ? Object.fromEntries(
              Object.entries(answers).map(([sid, value]) => [
                sid,
                value === right[sid] ? 'correct' : 'incorrect',
              ]),
            )
          : {},
        group,
      },
    });
    const [first, second] = ids;
    const partial =
      spec.rule === 'proportional' && first !== undefined && second !== undefined
        ? {
            partial: verdictCase(
              { [first]: right[first] ?? 'true', [second]: flip(right[second] ?? 'true') },
              'partial',
            ),
          }
        : {};
    elements.push({
      tag: trueFalseManifest.tag,
      id,
      inline: false,
      slotIds: ids,
      answered: right,
      verdicts: {
        correct: verdictCase(right, 'correct'),
        incorrect: verdictCase(wrong as Record<string, Value>, 'incorrect'),
        ...partial,
        empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
      },
      solution: right,
      // Every statement says its right answer, except one whose answer already shows "correct".
      solutionTexts: (t, shown) =>
        ids
          .filter((sid) => !((shown.answers[sid] ?? '') !== '' && shown.feedback?.slots[sid] === 'correct'))
          .map((sid) => t('ui.solution', { answer: t(`ui.${right[sid]}`) })),
      labels: (t) => [t('ui.hint', { count: ids.length }), t('ui.true'), t('ui.false')],
      // Tab lands on the checked radio of the first pair (or its first radio); ArrowDown checks the other one.
      editKeys: '{ArrowDown}',
      unitsPerSlot: true,
    });
    const prompt = spec.prompt === null ? '' : `<astl-prompt>${spec.prompt}</astl-prompt>`;
    const statements = spec.statements.map(
      (statement, s) => `<astl-statement id="${ids[s]}">${statement.html}</astl-statement>`,
    );
    return `<astl-true-false id="${id}" v="1">${prompt}${statements.join('')}</astl-true-false>`;
  });
  return {
    name,
    lang: options.lang ?? 'pl',
    dir: options.dir ?? 'ltr',
    markup: blocks.join('\n'),
    elements,
    seed: null,
  };
}

const LONG = [
  'Wydra europejska to drapieżny ssak z rodziny łasicowatych, który świetnie pływa i nurkuje, poluje głównie na ryby, a gęste futro chroni ją przed zimną wodą przez cały rok.',
  'Pstrąg potokowy lubi ciepłe, mętne i wolno płynące wody nizinne, w których jest bardzo mało tlenu, a zimą śpi zakopany w mule na dnie stawu aż do wiosny.',
  'Bajkał na Syberii to najgłębsze jezioro świata: w najgłębszym miejscu dno leży ponad 1600 metrów pod powierzchnią, a w jeziorze jest około jednej piątej słodkiej wody powierzchniowej Ziemi.',
];

const EIGHT: BlockSpec['statements'] = [
  { html: '<code>7 × 8 = 56</code>', answer: 'true' },
  { html: 'Trójkąt ma cztery boki.', answer: 'false' },
  { html: 'Lód to zamarznięta woda.', answer: 'true' },
  { html: 'Pacyfik to najmniejszy ocean.', answer: 'false' },
  { html: 'Nietoperze są ssakami.', answer: 'true' },
  { html: 'Pająk ma sześć nóg.', answer: 'false' },
  { html: 'Kilometr to 1000 metrów.', answer: 'true' },
  { html: 'Dźwięk jest szybszy od światła.', answer: 'false' },
];

const TRUE_FALSE_DATASETS: readonly Dataset[] = [
  trueFalseDataset('three statements', {
    blocks: [
      {
        prompt: 'Czy te zdania o <em>Układzie Słonecznym</em> są prawdziwe?',
        statements: [
          { html: 'Ziemia krąży wokół Słońca.', answer: 'true' },
          { html: 'Księżyc jest planetą.', answer: 'false' },
          { html: 'Mars ma dwa księżyce.', answer: 'true' },
        ],
      },
    ],
  }),
  trueFalseDataset('one statement, no prompt', {
    blocks: [{ prompt: null, statements: [{ html: 'Woda wrze w 50 °C.', answer: 'false' }] }],
  }),
  trueFalseDataset('eight statements, per statement', {
    blocks: [{ prompt: 'Prawda czy fałsz? Punkt za każde zdanie.', rule: 'proportional', statements: EIGHT }],
  }),
  trueFalseDataset('long statements, no prompt', {
    blocks: [
      {
        prompt: null,
        rule: 'proportional',
        statements: [
          { html: LONG[0] ?? '', answer: 'true' },
          { html: LONG[1] ?? '', answer: 'false' },
          { html: LONG[2] ?? '', answer: 'true' },
        ],
      },
    ],
  }),
  trueFalseDataset('inline formatting and lang spans', {
    blocks: [
      {
        prompt: 'Przeczytaj zdania o <strong>zwierzętach</strong>. Które są <em>prawdziwe</em>?',
        statements: [
          { html: 'Po angielsku „kot” to <span lang="en">cat</span>.', answer: 'true' },
          { html: 'Żółw błotny jest <mark>ssakiem</mark>.', answer: 'false' },
          { html: '<span lang="de"><strong>Hund</strong></span> to po niemiecku pies.', answer: 'true' },
        ],
      },
    ],
  }),
  trueFalseDataset('two blocks', {
    blocks: [
      {
        prompt: 'Liczby',
        statements: [
          { html: '2 + 2 = 4', answer: 'true' },
          { html: '3 + 3 = 7', answer: 'false' },
        ],
      },
      {
        prompt: 'Kolory',
        rule: 'proportional',
        statements: [
          { html: 'Trawa jest zielona.', answer: 'true' },
          { html: 'Śnieg jest czarny.', answer: 'false' },
        ],
      },
    ],
  }),
  trueFalseDataset('Cyrillic', {
    lang: 'uk',
    blocks: [
      {
        prompt: 'Правда чи неправда?',
        statements: [
          { html: 'Київ - столиця України.', answer: 'true' },
          { html: 'Кріт - це риба.', answer: 'false' },
        ],
      },
    ],
  }),
  trueFalseDataset('Arabic RTL', {
    lang: 'ar',
    dir: 'rtl',
    blocks: [
      {
        prompt: 'هل هذه الجمل صحيحة أم خاطئة؟',
        rule: 'proportional',
        statements: [
          { html: 'الشمس نجم.', answer: 'true' },
          { html: 'للعنكبوت ست أرجل.', answer: 'false' },
          { html: 'كلمة <span lang="en">cat</span> تعني قطة.', answer: 'true' },
        ],
      },
    ],
  }),
];

// Element tests on one hand-written view.

const ID = 'kx91qwertyuiopas';
const S1 = 'ka0bqwertyuiopas';
const S2 = 'k55cqwertyuiopas';
const S3 = 'kr2mqwertyuiopas';
const TEXTS = ['Ziemia krąży wokół Słońca.', 'Księżyc jest planetą.', 'Mars ma dwa księżyce.'];

const view = (prompt = '<astl-prompt>Czy te zdania są <em>prawdziwe</em>?</astl-prompt>') =>
  `<astl-true-false id="${ID}" v="1">${prompt}` +
  `<astl-statement id="${S1}">${TEXTS[0]}</astl-statement><astl-statement id="${S2}">${TEXTS[1]}</astl-statement>` +
  `<astl-statement id="${S3}">${TEXTS[2]}</astl-statement></astl-true-false>`;

beforeAll(() => {
  if (!customElements.get(trueFalseManifest.tag))
    customElements.define(trueFalseManifest.tag, TrueFalseElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(overrides: Partial<ElementContext> = {}): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...trueFalseMessages] });
  return {
    locale: 'pl',
    t: (key, params) => {
      const own = i18n.t('pl', 'astl.true-false', key, params);
      return own === key ? i18n.t('pl', 'astl.player', key, params) : own;
    },
    announce: () => {},
    number: 0,
    seed: null,
    ...overrides,
  };
}

async function mount(markup: string = view(), context: ElementContext | null = polish()) {
  installTokens();
  const host = document.createElement('div');
  host.lang = 'pl';
  host.innerHTML = markup;
  const element = host.querySelector('astl-true-false') as TrueFalseElement;
  if (context) element.attach(context);
  document.body.append(host);
  await element.updateComplete;
  return element;
}

const root = (element: TrueFalseElement) => element.shadowRoot as ShadowRoot;
const radios = (element: TrueFalseElement) => [...root(element).querySelectorAll<HTMLInputElement>('input')];
const rows = (element: TrueFalseElement) => [...root(element).querySelectorAll<HTMLElement>('.statement')];
const checked = (element: TrueFalseElement) =>
  rows(element).map((row) => row.querySelector<HTMLInputElement>('input:checked')?.value ?? null);

function changes(element: TrueFalseElement): ChangeDetail[] {
  const seen: ChangeDetail[] = [];
  element.addEventListener(PlayerEvent.change, (e) => seen.push((e as CustomEvent<ChangeDetail>).detail));
  return seen;
}

describe('astl-true-false', () => {
  it('slots the prompt into the legend and each statement next to its own pair of radios', async () => {
    const element = await mount();
    const before = element.innerHTML;
    const legend = root(element).querySelector('legend') as HTMLLegendElement;
    expect(
      (legend.querySelector('slot') as HTMLSlotElement).assignedElements().map((el) => el.localName),
    ).toEqual(['astl-prompt']);
    expect(legend.querySelector('.hint')?.textContent).toBe('Oceń każde zdanie: prawda czy fałsz');
    expect(element.slotIds).toEqual([S1, S2, S3]);
    expect(radios(element).map((r) => [r.name, r.value])).toEqual([
      [S1, 'true'],
      [S1, 'false'],
      [S2, 'true'],
      [S2, 'false'],
      [S3, 'true'],
      [S3, 'false'],
    ]);
    const slotted = [...root(element).querySelectorAll<HTMLSlotElement>('slot[data-statement]')].map((slot) =>
      slot.assignedNodes().map((n) => n.textContent),
    );
    expect(slotted).toEqual(TEXTS.map((text) => [text]));
    // What a label shows; its bold copy (the width it keeps for a pick in hc) is hidden from everyone.
    const labels = [...root(element).querySelectorAll('label')];
    expect(labels.map((l) => l.querySelector('.label > :not(.sizer)')?.textContent)).toEqual([
      'Prawda',
      'Fałsz',
      'Prawda',
      'Fałsz',
      'Prawda',
      'Fałsz',
    ]);
    expect(labels.every((l) => l.querySelector('.sizer')?.getAttribute('aria-hidden') === 'true')).toBe(true);
    // Manual slot assignment leaves the view's light DOM as it was.
    expect(element.innerHTML).toBe(before);
  });

  it('names the block by its prompt, each pair by its statement and each radio True or False', async () => {
    const element = await mount();
    expect(page.getByRole('group', { name: /Czy te zdania są prawdziwe\?/ }).element()).toBe(
      root(element).querySelector('fieldset'),
    );
    for (const [i, text] of TEXTS.entries()) {
      const group = page.getByRole('radiogroup', { name: text }).element();
      expect(group).toBe(rows(element)[i]?.querySelector('[role="radiogroup"]'));
      expect([...group.querySelectorAll('input')].map((r) => r.value)).toEqual(['true', 'false']);
    }
    expect(page.getByRole('radio', { name: 'Prawda' }).elements()).toHaveLength(3);
    expect(page.getByRole('radio', { name: 'Fałsz' }).elements()).toHaveLength(3);
  });

  it('works with the keyboard: Tab between statements, arrows within a pair, Space', async () => {
    const element = await mount();
    const seen = changes(element);
    const focused = () => root(element).activeElement as HTMLInputElement | null;
    await userEvent.tab();
    expect([focused()?.name, focused()?.value]).toEqual([S1, 'true']);
    await userEvent.keyboard(' ');
    expect(seen.at(-1)).toEqual({ answers: { [S1]: 'true' } });
    await userEvent.keyboard('{ArrowDown}');
    expect([focused()?.name, focused()?.value]).toEqual([S1, 'false']);
    expect(seen.at(-1)).toEqual({ answers: { [S1]: 'false' } });
    await userEvent.keyboard('{ArrowUp}');
    expect(seen.at(-1)).toEqual({ answers: { [S1]: 'true' } });
    await userEvent.tab();
    expect([focused()?.name, focused()?.value]).toEqual([S2, 'true']);
    await userEvent.keyboard('{ArrowRight}');
    expect(seen.at(-1)).toEqual({ answers: { [S2]: 'false' } });
    await userEvent.tab();
    expect(focused()?.name).toBe(S3);
    expect(element.getAnswers()).toEqual({ [S1]: 'true', [S2]: 'false' });
    expect(element.units()).toEqual({ answered: 2, total: 3 });
    expect(checked(element)).toEqual(['true', 'false', null]);
    // Shift+Tab goes back to the checked radio of the previous pair.
    await userEvent.tab({ shift: true });
    expect([focused()?.name, focused()?.value]).toEqual([S2, 'false']);
  });

  it('answers by clicking a label; a click on the statement text changes nothing', async () => {
    const element = await mount();
    const seen = changes(element);
    await userEvent.click(root(element).querySelectorAll('label')[3] as HTMLElement);
    expect(element.getAnswers()).toEqual({ [S2]: 'false' });
    await userEvent.click(element.querySelector(`astl-statement[id="${S3}"]`) as HTMLElement);
    expect(element.getAnswers()).toEqual({ [S2]: 'false' });
    expect(seen).toEqual([{ answers: { [S2]: 'false' } }]);
    // No delegated focus: the click on the third statement did not jump to the first pair.
    expect(root(element).activeElement?.getAttribute('name') ?? null).not.toBe(S1);
  });

  it('keeps unanswered statements unanswered: set, clear, and values it cannot show', async () => {
    const element = await mount();
    const seen = changes(element);
    element.setAnswers({ [S1]: 'false', [S3]: 'true', kunknownstatement0: 'true' });
    await element.updateComplete;
    expect(element.getAnswers()).toEqual({ [S1]: 'false', [S3]: 'true' });
    expect(checked(element)).toEqual(['false', null, 'true']);
    expect(element.units()).toEqual({ answered: 2, total: 3 });
    element.setAnswers({ [S1]: '' });
    element.setAnswers({ [S3]: 'TRUE' } as Answers);
    await element.updateComplete;
    expect(element.getAnswers()).toEqual({});
    expect(checked(element)).toEqual([null, null, null]);
    expect(element.units()).toEqual({ answered: 0, total: 3 });
    expect(seen).toEqual([]);
  });

  it('shows a verdict per statement with icon, visible word and border style, and the block verdict', async () => {
    const element = await mount();
    element.setAnswers({ [S1]: 'true', [S2]: 'true' });
    element.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'partial' };
    await element.updateComplete;
    expect(rows(element).map((r) => r.dataset.verdict ?? null)).toEqual(['correct', 'incorrect', null]);
    expect(rows(element).map((r) => getComputedStyle(r).borderBlockStartStyle)).toEqual([
      'solid',
      'dashed',
      'solid',
    ]);
    const words = rows(element).map((r) => r.querySelector('.astl-verdict-word')?.textContent ?? null);
    expect(words).toEqual(['Dobrze', 'Jeszcze nie', null]);
    expect(rows(element).map((r) => r.querySelector('.astl-verdict svg') !== null)).toEqual([
      true,
      true,
      false,
    ]);
    const [, , s2True, s2False, s3True] = radios(element);
    expect(s2True?.getAttribute('aria-describedby')).toBe('verdict-1');
    expect(s2False?.getAttribute('aria-describedby')).toBe('verdict-1');
    expect(s3True?.hasAttribute('aria-describedby')).toBe(false);
    const line = root(element).querySelector('.group-verdict') as HTMLElement;
    expect([line.dataset.verdict, line.textContent?.trim()]).toEqual(['partial', 'Częściowo dobrze']);

    // Editing a statement clears its own verdict and the block verdict, not the others.
    await userEvent.click(s2False as HTMLInputElement);
    expect(element.feedback).toEqual({ slots: { [S1]: 'correct' }, group: null });
    await element.updateComplete;
    expect(rows(element).map((r) => r.dataset.verdict ?? null)).toEqual(['correct', null, null]);
    expect(root(element).querySelector('.group-verdict')).toBeNull();
  });

  it('shows the right answer of every statement not shown as correct, and locks the radios', async () => {
    const element = await mount();
    element.setAnswers({ [S1]: 'true', [S2]: 'true' });
    element.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'partial' };
    element.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
    element.disabled = true;
    await element.updateComplete;
    const marks = rows(element).map((r) => r.querySelector('[part="solution"]')?.textContent?.trim() ?? null);
    expect(marks).toEqual([null, 'Poprawna odpowiedź: Fałsz', 'Poprawna odpowiedź: Prawda']);
    expect(rows(element)[1]?.querySelector('[part="solution"] svg')).not.toBeNull();
    const [, , s2True, , s3True] = radios(element);
    expect(s2True?.getAttribute('aria-describedby')).toBe('verdict-1 solution-1');
    expect(s3True?.getAttribute('aria-describedby')).toBe('solution-2');
    expect(radios(element).every((r) => r.disabled)).toBe(true);
    const seen = changes(element);
    await userEvent.click(root(element).querySelectorAll('label')[5] as HTMLElement, { force: true });
    expect(element.getAnswers()).toEqual({ [S1]: 'true', [S2]: 'true' });
    expect(seen).toEqual([]);
    // Without verdicts (all-or-nothing scoring), every statement says its right answer.
    element.feedback = { slots: {}, group: 'incorrect' };
    await element.updateComplete;
    expect(rows(element).map((r) => r.querySelector('[part="solution"]') !== null)).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('says a single statement once: its own hint, its verdict without a block line repeating it', async () => {
    const element = await mount(
      `<astl-true-false id="${ID}" v="1"><astl-statement id="${S1}">${TEXTS[0]}</astl-statement></astl-true-false>`,
    );
    expect(root(element).querySelector('.hint')?.textContent).toBe('Oceń zdanie: prawda czy fałsz');
    element.feedback = { slots: {}, group: 'empty' };
    await element.updateComplete;
    expect([...root(element).querySelectorAll('.astl-verdict')].map((v) => v.textContent?.trim())).toEqual([
      'Brak odpowiedzi',
    ]);
    element.setAnswers({ [S1]: 'false' });
    element.feedback = { slots: { [S1]: 'incorrect' }, group: 'incorrect' };
    await element.updateComplete;
    expect([...root(element).querySelectorAll('.astl-verdict')].map((v) => v.textContent?.trim())).toEqual([
      'Jeszcze nie',
    ]);
    expect(root(element).querySelector('.group-verdict')).toBeNull();
    expect(rows(element)[0]?.dataset.verdict).toBe('incorrect');
  });

  it('exposes every CSS part of its manifest', async () => {
    const element = await mount();
    element.setAnswers({ [S1]: 'false' });
    element.feedback = { slots: { [S1]: 'incorrect' }, group: 'incorrect' };
    element.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
    await element.updateComplete;
    const parts = new Set([...root(element).querySelectorAll('[part]')].map((el) => el.getAttribute('part')));
    expect(parts).toEqual(new Set(trueFalseManifest.cssParts));
  });

  it('has no serious accessibility violations with verdicts and solutions', async () => {
    const element = await mount(view(''));
    element.setAnswers({ [S1]: 'true', [S2]: 'true' });
    element.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'partial' };
    element.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
    await element.updateComplete;
    const results = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(trueFalseElement).toEqual({
      manifest: trueFalseManifest,
      element: TrueFalseElement,
      messages: trueFalseMessages,
    });
    const [en, pl] = trueFalseMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-true-false layout', () => {
  const dataset = TRUE_FALSE_DATASETS[0] as Dataset;
  const arabic = TRUE_FALSE_DATASETS.find((d) => d.dir === 'rtl') as Dataset;
  const boxes = async (
    data: Dataset,
    width: number,
    theme: 'light' | 'hc' = 'light',
    answers: Answers = {},
  ) => {
    const mounted = await mountDataset(data, {
      registrations: [trueFalseElement],
      locale: 'pl',
      width,
      theme,
    });
    mounted.elements[0]?.setAnswers(answers);
    await settle(mounted.elements);
    const shadow = mounted.elements[0]?.shadowRoot as ShadowRoot;
    return [...shadow.querySelectorAll('.statement')].map((row) => ({
      row: row.getBoundingClientRect(),
      text: (row.querySelector('.text') as HTMLElement).getBoundingClientRect(),
      pair: (row.querySelector('.pair') as HTMLElement).getBoundingClientRect(),
      options: [...row.querySelectorAll('[part~="option"]')].map((o) => o.getBoundingClientRect()),
    }));
  };

  it('puts the statement above its pair at 390 px, the pair across the row in two equal halves', async () => {
    for (const { text, pair, options } of await boxes(dataset, 390)) {
      expect(pair.top).toBeGreaterThanOrEqual(text.bottom);
      expect(Math.abs(pair.width - text.width)).toBeLessThanOrEqual(1);
      const [a, b] = options as [DOMRect, DOMRect];
      expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
      expect(a.top).toBe(b.top);
      expect(a.height).toBeGreaterThanOrEqual(44);
    }
  });

  it('puts the pair beside the statement at 1280 px, in one column for every row', async () => {
    const shown = await boxes(dataset, 1280);
    for (const { text, pair } of shown) {
      expect(pair.left).toBeGreaterThan(text.right);
      expect(pair.top).toBeLessThan(text.bottom);
      expect(pair.bottom).toBeGreaterThan(text.top);
    }
    expect(new Set(shown.map((s) => Math.round(s.pair.left))).size).toBe(1);
  });

  it('keeps the pairs in line when picks turn bold (hc): labels keep the width of their bold form', async () => {
    const ids = dataset.elements[0]?.slotIds ?? [];
    const pristine = await boxes(dataset, 1280, 'hc');
    document.body.replaceChildren();
    const picked = await boxes(
      dataset,
      1280,
      'hc',
      Object.fromEntries(ids.map((id, i) => [id, i % 2 === 0 ? 'false' : 'true'])),
    );
    const geometry = (shown: typeof picked) =>
      shown.map((s) => [Math.round(s.pair.left), Math.round(s.pair.width)].join(' '));
    expect(new Set(geometry(picked)).size).toBe(1);
    expect(geometry(picked)).toEqual(geometry(pristine));
  });

  it('mirrors both layouts in right-to-left content', async () => {
    for (const { text, pair, options } of await boxes(arabic, 1280)) {
      expect(pair.right).toBeLessThan(text.left);
      // "True" comes first in reading order: on the right.
      expect((options[0] as DOMRect).left).toBeGreaterThan((options[1] as DOMRect).left);
    }
    document.body.replaceChildren();
    for (const { text, pair } of await boxes(arabic, 390))
      expect(pair.top).toBeGreaterThanOrEqual(text.bottom);
  });
});

describe('astl-true-false in high contrast', () => {
  it('paints locked radios at full contrast and marks the pick with a bar and bold text', async () => {
    const dataset = TRUE_FALSE_DATASETS[0] as Dataset;
    const mounted = await mountDataset(dataset, {
      registrations: [trueFalseElement],
      locale: 'pl',
      theme: 'hc',
    });
    const [element] = mounted.elements;
    const [cased] = dataset.elements;
    if (element === undefined || cased === undefined) throw new Error('no element');
    element.setAnswers({ [cased.slotIds[0] as string]: 'false' });
    element.disabled = true;
    await settle(mounted.elements);
    const shadow = element.shadowRoot as ShadowRoot;
    const style = (el: Element | null, pseudo?: string) => getComputedStyle(el as Element, pseudo);
    const on = shadow.querySelector('input:checked');
    const off = shadow.querySelector('input:not(:checked)');
    expect([style(on).backgroundColor, style(on).borderBlockStartColor]).toEqual([
      'rgb(0, 0, 0)',
      'rgb(0, 0, 0)',
    ]);
    expect([style(off).backgroundColor, style(off).borderBlockStartColor]).toEqual([
      'rgb(255, 255, 255)',
      'rgb(0, 0, 0)',
    ]);
    const selected = shadow.querySelector('[part~="option"][data-selected]');
    const other = shadow.querySelector('[part~="option"]:not([data-selected])');
    expect([style(selected, '::before').inlineSize, style(selected).fontWeight]).toEqual(['6px', '700']);
    expect(style(other, '::before').content).toBe('none');
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([trueFalseElement], TRUE_FALSE_DATASETS);
});
