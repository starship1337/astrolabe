import {
  type Answers,
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type GroupVerdict,
  type MessageCatalog,
  PlayerEvent,
  type Translate,
} from '@astl/core';
import { playerMessages } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  type Dataset,
  describeElementMatrix,
  type ElementCase,
  expectNoSeriousViolations,
  installTokens,
  mountDataset,
  opaqueId,
  settle,
  type VerdictCase,
} from '../../../player/src/testing/index.js';
import { TrueFalseElement, trueFalseElement } from './element.js';
import { trueFalseManifest } from './manifest.js';
import { trueFalseUiMessages } from './ui-messages.js';

// Datasets: hand-written views (what the compiler would produce) with everything the state appliers and invariants
// of the player's test kit need. The compiled fixtures run in the component matrix and e2e.

type Value = 'true' | 'false';

interface BlockSpec {
  /** Prompt markup; null = no prompt. */
  readonly prompt: string | null;
  readonly statements: readonly { readonly html: string; readonly answer: Value }[];
  /** `proportional` (the `per-statement` mode) gives a verdict per statement and `partial`. */
  readonly rule?: 'all-correct' | 'proportional';
  /** The author's names of the true and the false button. */
  readonly names?: readonly [string, string];
}

const flip = (value: Value): Value => (value === 'true' ? 'false' : 'true');

function trueFalseDataset(
  name: string,
  options: { readonly blocks: readonly BlockSpec[]; readonly lang?: string },
): Dataset {
  const elements: ElementCase[] = [];
  const blocks = options.blocks.map((spec, b) => {
    const id = opaqueId(`${name}/true-false/${b}`);
    const ids = spec.statements.map((_, s) => opaqueId(`${name}/true-false/${b}/statement/${s}`));
    /** What the button of `value` says: the author's name, else the UI's. */
    const nameOf = (t: Translate, value: Value) => spec.names?.[value === 'true' ? 0 : 1] ?? t(`ui.${value}`);
    const right: Record<string, Value> = {};
    ids.forEach((sid, s) => {
      right[sid] = spec.statements[s]?.answer ?? 'true';
    });
    const wrong = Object.fromEntries(ids.map((sid) => [sid, flip(right[sid] ?? 'true')]));
    // All-or-nothing groups with several slots show only the block verdict until all are right, then every statement
    // is right; one statement shows its own too.
    const perStatement = spec.rule === 'proportional' || ids.length === 1;
    const verdictCase = (answers: Readonly<Record<string, Value>>, group: GroupVerdict): VerdictCase => ({
      answers,
      feedback: {
        slots:
          perStatement || group === 'correct'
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
          .map((sid) => `${t('ui.solution')} ${nameOf(t, right[sid] ?? 'true')}`),
      labels: (t) => {
        const [yes, no] = [nameOf(t, 'true'), nameOf(t, 'false')];
        const hint = spec.names
          ? t('ui.hintNamed', { count: ids.length, yes, no })
          : t('ui.hint', { count: ids.length });
        return [hint, yes, no];
      },
      // Tab lands on the checked radio of the first pair (or its first radio); ArrowDown checks the other one.
      editKeys: '{ArrowDown}',
      unitsPerSlot: true,
    });
    const prompt = spec.prompt === null ? '' : `<astl-prompt>${spec.prompt}</astl-prompt>`;
    const statements = spec.statements.map(
      (statement, s) => `<astl-statement id="${ids[s]}">${statement.html}</astl-statement>`,
    );
    const names = spec.names ? ` true-label="${spec.names[0]}" false-label="${spec.names[1]}"` : '';
    return `<astl-true-false id="${id}" v="1"${names}>${prompt}${statements.join('')}</astl-true-false>`;
  });
  return {
    name,
    lang: options.lang ?? 'pl',
    dir: 'ltr',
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
  trueFalseDataset('the author names the buttons', {
    blocks: [
      {
        prompt: 'Czy te zwierzęta składają jaja?',
        names: ['Tak', 'Nie'],
        statements: [
          { html: 'Kura', answer: 'true' },
          { html: 'Krowa', answer: 'false' },
        ],
      },
      {
        prompt: 'Fakt czy opinia?',
        names: ['To fakt, który da się sprawdzić', 'To tylko czyjaś opinia'],
        rule: 'proportional',
        statements: [
          { html: 'Pająk ma osiem nóg.', answer: 'true' },
          { html: 'Pająki są straszne.', answer: 'false' },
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
  const i18n = createI18n({ catalogs: [...playerMessages, ...trueFalseUiMessages] });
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
    expect(legend.querySelector('.hint')?.textContent).toBe('Oceń każde zdanie: prawda czy fałsz.');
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

  it('names the block by its prompt, each pair by its number and statement and each radio True or False', async () => {
    const element = await mount();
    expect(page.getByRole('group', { name: /Czy te zdania są prawdziwe\?/ }).element()).toBe(
      root(element).querySelector('fieldset'),
    );
    for (const [i, text] of TEXTS.entries()) {
      const group = page.getByRole('radiogroup', { name: `${i + 1} ${text}` }).element();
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
    // Marked one by one: the unanswered statement shows "no answer", dotted.
    expect(rows(element).map((r) => r.dataset.verdict ?? null)).toEqual(['correct', 'incorrect', 'empty']);
    expect(rows(element).map((r) => getComputedStyle(r).borderBlockStartStyle)).toEqual([
      'solid',
      'dashed',
      'dotted',
    ]);
    const words = rows(element).map((r) => r.querySelector('.astl-verdict-word')?.textContent ?? null);
    expect(words).toEqual(['Dobrze', 'Jeszcze nie', 'Brak odpowiedzi']);
    expect(rows(element).map((r) => r.querySelector('.astl-verdict svg') !== null)).toEqual([
      true,
      true,
      true,
    ]);
    const [, , s2True, s2False, s3True] = radios(element);
    expect(s2True?.getAttribute('aria-describedby')).toBe('verdict-1');
    expect(s2False?.getAttribute('aria-describedby')).toBe('verdict-1');
    expect(s3True?.getAttribute('aria-describedby')).toBe('verdict-2');
    const line = root(element).querySelector('.group-verdict') as HTMLElement;
    expect([line.dataset.verdict, line.textContent?.trim()]).toEqual(['partial', 'Częściowo dobrze']);

    // Editing a statement clears its own verdict and the block verdict, not the others.
    await userEvent.click(s2False as HTMLInputElement);
    expect(element.feedback).toEqual({ slots: { [S1]: 'correct' }, group: null });
    await element.updateComplete;
    expect(rows(element).map((r) => r.dataset.verdict ?? null)).toEqual(['correct', null, 'empty']);
    expect(root(element).querySelector('.group-verdict')).toBeNull();
  });

  it('shows the right answer of every statement not shown as correct, and locks the radios', async () => {
    const element = await mount();
    element.setAnswers({ [S1]: 'true', [S2]: 'true' });
    element.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'partial' };
    element.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
    element.disabled = true;
    await element.updateComplete;
    const marks = rows(element).map(
      (r) => r.querySelector('[part="solution"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    );
    expect(marks).toEqual([null, 'Poprawna odpowiedź: Fałsz', 'Poprawna odpowiedź: Prawda']);
    expect(rows(element)[1]?.querySelector('[part="solution"] svg')).not.toBeNull();
    const [, , s2True, , s3True] = radios(element);
    expect(s2True?.getAttribute('aria-describedby')).toBe('verdict-1 solution-1');
    expect(s3True?.getAttribute('aria-describedby')).toBe('verdict-2 solution-2');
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
    expect(root(element).querySelector('.hint')?.textContent).toBe('Oceń zdanie: prawda czy fałsz.');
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
    // The head is the table's: the list shows every other part.
    expect(parts).toEqual(new Set(trueFalseManifest.cssParts.filter((part) => part !== 'head')));
    const table = await mount(view().replace(`id="${ID}" v="1"`, `id="${ID}" v="1" variant="table"`));
    expect(root(table).querySelectorAll('[part="head"]')).toHaveLength(1);
  });

  it('in a table: a head naming the columns, each row a radio group named by its statement, each radio by its column', async () => {
    const table = await mount(
      view().replace(`id="${ID}" v="1"`, `id="${ID}" v="1" variant="table" true-label="P" false-label="F"`),
    );
    const head = root(table).querySelector('[part="head"]') as HTMLElement;
    expect([...head.children].map((cell) => cell.textContent?.trim())).toEqual(['Zdanie', 'P', 'F']);
    expect(head.getAttribute('aria-hidden')).toBe('true');
    const [first] = rows(table);
    expect(first?.getAttribute('role')).toBe('radiogroup');
    const name = root(table).getElementById(first?.getAttribute('aria-labelledby') ?? '');
    expect(name?.textContent?.replace(/\s+/g, ' ').trim()).toBe('1');
    expect(name?.querySelector('slot')?.assignedNodes()[0]?.textContent).toBe(TEXTS[0]);
    const [p, f] = [...(first?.querySelectorAll('input') ?? [])];
    expect([p?.labels?.[0]?.textContent?.trim(), f?.labels?.[0]?.textContent?.trim()]).toEqual(['P', 'F']);
    await expectNoSeriousViolations(table);
  });

  it('in a table: the answer columns line up with the head and stay beside the statements on a phone', async () => {
    const table = await mount(view().replace(`id="${ID}" v="1"`, `id="${ID}" v="1" variant="table"`));
    const columns = () => {
      const head = [...(root(table).querySelector('[part="head"]')?.children ?? [])].map((cell) =>
        Math.round(cell.getBoundingClientRect().left),
      );
      const cells = rows(table).map((row) =>
        [...row.querySelectorAll('.col')].map((col) => Math.round(col.getBoundingClientRect().left)),
      );
      return { head, cells };
    };
    for (const width of ['48rem', '20rem']) {
      table.style.inlineSize = width;
      await table.updateComplete;
      const { head, cells } = columns();
      for (const row of cells) expect(row).toEqual(head.slice(1));
      const text = rows(table)[0]?.querySelector('.text')?.getBoundingClientRect();
      expect((text?.right ?? 0) <= (head[1] ?? 0) + 1).toBe(true);
    }
  });

  it('in a table: a row shows its verdict in its own border, and an unanswered one "no answer"', async () => {
    const table = await mount(view().replace(`id="${ID}" v="1"`, `id="${ID}" v="1" variant="table"`));
    table.setAnswers({ [S1]: 'true', [S2]: 'true' });
    table.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'incorrect' };
    await table.updateComplete;
    expect(rows(table).map((row) => row.dataset.verdict)).toEqual(['correct', 'incorrect', 'empty']);
    expect(rows(table).map((row) => getComputedStyle(row).borderTopStyle)).toEqual([
      'solid',
      'dashed',
      'dotted',
    ]);
  });

  it('in a table: an answered row keeps its height when checked, its verdict on the pick and the solution a tick on the right answer', async () => {
    const table = await mount(view().replace(`id="${ID}" v="1"`, `id="${ID}" v="1" variant="table"`));
    const heights = () => rows(table).map((row) => Math.round(row.getBoundingClientRect().height));
    /** Whether `mark` sits on the top inline-end corner of the radio box in `row`'s column `column`. */
    const onCorner = (mark: Element | null | undefined, row: HTMLElement | undefined, column: number) => {
      const box = row
        ?.querySelectorAll('.col')
        [column]?.querySelector('[part~="option"]')
        ?.getBoundingClientRect();
      const tick = mark?.getBoundingClientRect();
      if (box === undefined || tick === undefined) return false;
      return tick.top < box.top + tick.height / 2 && tick.bottom > box.top && tick.right >= box.right - 1;
    };
    for (const width of ['48rem', '20rem']) {
      table.style.inlineSize = width;
      table.setAnswers({ [S1]: 'true', [S2]: 'true' });
      table.feedback = null;
      table.solution = null;
      await table.updateComplete;
      const before = heights();
      table.feedback = { slots: { [S1]: 'correct', [S2]: 'incorrect' }, group: 'incorrect' };
      table.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
      await table.updateComplete;
      const [first, second, third] = rows(table);
      expect(heights().slice(0, 2), width).toEqual(before.slice(0, 2));
      // Right: its verdict on the pick, no solution beside it. Wrong: the verdict on the pick ("true", the first
      // column), the tick on the right answer ("false", the second), with its words.
      expect(onCorner(first?.querySelector('.astl-verdict'), first, 0), width).toBe(true);
      expect(first?.querySelector('[part="solution"]'), width).toBeNull();
      expect(onCorner(second?.querySelector('.astl-verdict'), second, 0), width).toBe(true);
      const mark = second?.querySelector('[part="solution"]');
      expect(onCorner(mark, second, 1), width).toBe(true);
      expect(mark?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Poprawna odpowiedź: Fałsz');
      // No answer: nothing to mark in the cells, so its icon follows the statement; the tick still shows the answer.
      expect(third?.querySelector('.lead > .astl-verdict')?.getAttribute('data-verdict'), width).toBe(
        'empty',
      );
      expect(onCorner(third?.querySelector('[part="solution"]'), third, 0), width).toBe(true);
      expect(root(table).querySelector('.note'), width).toBeNull();
    }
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
      messages: trueFalseUiMessages,
    });
    const [en, pl] = trueFalseUiMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-true-false, numbers and the button names', () => {
  const named = (attributes: string) => view().replace('v="1"', `v="1"${attributes}`);
  const labels = (element: TrueFalseElement) =>
    [...root(element).querySelectorAll('.label')].map((label) => [
      label.querySelector(':not(.sizer)')?.textContent,
      label.getAttribute('lang'),
    ]);

  it('numbers the statements when there are several, before the text that names each pair', async () => {
    const element = await mount();
    expect(rows(element).map((row) => row.querySelector('.text .number')?.textContent)).toEqual([
      '1',
      '2',
      '3',
    ]);
    document.body.replaceChildren();
    const one = await mount(
      view().replace(/<astl-statement id="k55c.*<\/astl-true-false>/, '</astl-true-false>'),
    );
    expect(one.slotIds).toEqual([S1]);
    expect(root(one).querySelector('.number')).toBeNull();
    expect(page.getByRole('radiogroup', { name: TEXTS[0] ?? '' }).element()).not.toBeNull();
  });

  it('Given twelve statements, Then every text starts on one line: the rings of a block are as wide as its widest number', async () => {
    const twelve = Array.from(
      { length: 12 },
      (_, k) =>
        `<astl-statement id="k${k}tf${'q'.repeat(12)}">${k + 1} · 2 = ${2 * (k + 1)}</astl-statement>`,
    ).join('');
    const element = await mount(`<astl-true-false id="${ID}" v="1">${twelve}</astl-true-false>`);
    const starts = rows(element).map((row) =>
      Math.round(row.querySelector('.text > :last-child')?.getBoundingClientRect().left ?? 0),
    );
    expect(starts).toHaveLength(12);
    expect(new Set(starts).size).toBe(1);
    // A block of up to nine keeps its rings round.
    document.body.replaceChildren();
    const three = rows(await mount())[0]
      ?.querySelector('.number')
      ?.getBoundingClientRect();
    expect(Math.round(three?.width ?? 0)).toBe(Math.round(three?.height ?? -1));
  });

  it('wraps a long statement under its own text, not under the number', async () => {
    const element = await mount(
      view().replace(TEXTS[0] ?? '', `${TEXTS[0]} ${'Bardzo długie zdanie. '.repeat(8)}`),
    );
    element.style.inlineSize = '20rem';
    await element.updateComplete;
    const [number, text] = [...(rows(element)[0]?.querySelectorAll('.text > *') ?? [])].map((el) =>
      el.getBoundingClientRect(),
    );
    expect(text?.height ?? 0).toBeGreaterThan(3 * (number?.height ?? 0));
    expect(text?.left ?? 0).toBeGreaterThanOrEqual(number?.right ?? 0);
  });

  it('Given a statement that starts with a number, Then its own number stands apart: in a ring, a space away, on its first line', async () => {
    const element = await mount(
      view().replace(TEXTS[0] ?? '', `7 · 1 = 1, ${'bardzo długie zdanie '.repeat(8)}`),
    );
    element.style.inlineSize = '20rem';
    await element.updateComplete;
    const number = rows(element)[0]?.querySelector<HTMLElement>('.number');
    const statement = element.querySelector('astl-statement');
    if (!number || !statement) throw new Error('no number or statement');
    const ring = getComputedStyle(number);
    expect(ring.borderInlineStartStyle).toBe('solid');
    expect(Number.parseFloat(ring.borderInlineStartWidth)).toBeGreaterThan(0);
    // The ring beside the first line of the text, with a space-3 (12px) gap before the text.
    const range = document.createRange();
    range.selectNodeContents(statement);
    const lines = [...range.getClientRects()];
    const [first] = lines;
    const box = number.getBoundingClientRect();
    expect(lines.length).toBeGreaterThan(2);
    expect((first?.left ?? 0) - box.right).toBeGreaterThanOrEqual(12);
    const middle = (r: { top: number; bottom: number }) => (r.top + r.bottom) / 2;
    expect(Math.abs(middle(box) - middle(first ?? box))).toBeLessThan((first?.height ?? 0) / 2);
  });

  it('Given a true-false with labels "Tak" and "Nie", Then each statement shows "Tak" and "Nie" buttons, in the content language', async () => {
    const element = await mount(named(' true-label="Tak" false-label="Nie"'));
    expect(page.getByRole('radio', { name: 'Tak' }).elements()).toHaveLength(3);
    expect(page.getByRole('radio', { name: 'Nie' }).elements()).toHaveLength(3);
    expect(labels(element)).toEqual(
      Array.from({ length: 3 }, () => [
        ['Tak', null],
        ['Nie', null],
      ]).flat(),
    );
    expect(root(element).querySelector('.hint')?.textContent).toBe(
      'Przy każdym zdaniu wybierz „Tak” albo „Nie”.',
    );
    // The answers stay true and false: grading does not change.
    const seen = changes(element);
    await userEvent.click(page.getByRole('radio', { name: 'Nie' }).first());
    expect(seen).toEqual([{ answers: { [S1]: 'false' } }]);
    element.feedback = { slots: { [S1]: 'incorrect' }, group: 'incorrect' };
    element.solution = { [S1]: 'true', [S2]: 'false', [S3]: 'true' };
    await element.updateComplete;
    expect(
      rows(element)[0]?.querySelector('[part="solution"]')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Poprawna odpowiedź: Tak');
    await expectNoSeriousViolations(document.body);
  });

  it('says True and False in the UI language unless both names are given', async () => {
    for (const attributes of [' true-label="Tak"', ' true-label=" " false-label="Nie"', '']) {
      const element = await mount(named(attributes));
      expect(labels(element).slice(0, 2), attributes).toEqual([
        ['Prawda', 'pl'],
        ['Fałsz', 'pl'],
      ]);
      expect(root(element).querySelector('.hint')?.textContent).toBe('Oceń każde zdanie: prawda czy fałsz.');
      document.body.replaceChildren();
    }
  });
});

describe('astl-true-false layout', () => {
  const dataset = TRUE_FALSE_DATASETS[0] as Dataset;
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

  it('keeps the pair inside the statement in a narrow column: halves while both names fit whole, else one per row', async () => {
    // A name on one line is a name not broken: "Prawda" and "Fałsz" are single words. A layout's column is at least
    // 10rem (the canvas adds 2 x 12 px here); at 120 px a name may break, but nothing leaves the border.
    const lines = (option: Element) => {
      const range = document.createRange();
      range.selectNodeContents(option.querySelector('.label > span:first-child') as Node);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    };
    const stacked = new Map<number, boolean>();
    for (const theme of ['light', 'dark', 'hc'] as const) {
      for (const width of [120, 184, 200, 240, 280, 320, 390]) {
        const mounted = await mountDataset(dataset, {
          registrations: [trueFalseElement],
          locale: 'pl',
          width,
          theme,
        });
        await settle(mounted.elements);
        const shadow = mounted.elements[0]?.shadowRoot as ShadowRoot;
        for (const row of shadow.querySelectorAll('.statement')) {
          const box = row.getBoundingClientRect();
          const border = Number.parseFloat(getComputedStyle(row).borderInlineEndWidth);
          const pair = (row.querySelector('.pair') as HTMLElement).getBoundingClientRect();
          const options = [...row.querySelectorAll('[part~="option"]')];
          const [a, b] = options.map((o) => o.getBoundingClientRect()) as [DOMRect, DOMRect];
          const at = `${theme} ${width}px`;
          for (const option of options) {
            const { left, right } = option.getBoundingClientRect();
            expect(left, at).toBeGreaterThanOrEqual(box.left + border - 0.5);
            expect(right, at).toBeLessThanOrEqual(box.right - border + 0.5);
            if (width >= 184) expect(lines(option), at).toBe(1);
          }
          if (a.top === b.top) {
            expect(Math.abs(a.width - b.width), at).toBeLessThanOrEqual(1);
          } else {
            expect(b.top, at).toBeGreaterThanOrEqual(a.bottom);
            expect(Math.abs(a.width - pair.width), at).toBeLessThanOrEqual(1);
            expect(Math.abs(b.width - pair.width), at).toBeLessThanOrEqual(1);
          }
          stacked.set(width, a.top !== b.top);
        }
        document.body.replaceChildren();
      }
    }
    expect(stacked.get(184)).toBe(true);
    expect(stacked.get(390)).toBe(false);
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

  it('gives a pair at most half the row, so the statement keeps the rest when the author names the buttons at length', async () => {
    const long = trueFalseDataset('long button names', {
      blocks: [
        {
          prompt: null,
          names: ['Prawda dla każdego zwierzęcia z listy', 'Fałsz dla co najmniej jednego z nich'],
          statements: [
            { html: 'Mają kręgosłup, czaszkę i serce, które pompuje krew.', answer: 'true' },
            { html: 'Oddychają płucami.', answer: 'false' },
          ],
        },
      ],
    });
    for (const width of [700, 1280]) {
      for (const { row, text, pair } of await boxes(long, width)) {
        expect(pair.width, `${width}px`).toBeLessThanOrEqual(row.width / 2);
        expect(pair.left, `${width}px`).toBeGreaterThan(text.right);
        expect(text.width, `${width}px`).toBeGreaterThan(row.width / 3);
      }
      document.body.replaceChildren();
    }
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
