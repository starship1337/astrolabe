/**
 * `<astl-categorise>` in a real browser. Table-driven over every categorise fixture (compiled view, engine verdicts
 * and solution) x state x theme, in Polish and English; then the three ways to move a card (keyboard, pointer drag,
 * tap and tap), announcements, restore, reduced motion and the picked look.
 */
import {
  type Answers,
  type ChangeDetail,
  compareCatalogs,
  type ElementFeedback,
  type MessageCatalog,
  PlayerEvent,
  type Solution,
  type Translate,
} from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  deepActiveElement,
  elementContext,
  expectKeyboardFocusRings,
  expectNoOverflow,
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
  expectVerdictBordersOnly,
  installTokens,
  TEST_THEMES,
  uiTranslator,
} from '../../../player/src/testing/index.js';
import { feedbackOf } from '../matrix/testing/display.js';
import { press } from '../matrix/testing/keyboard.js';
import { VERDICT_BORDER } from '../testing/driver.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { type AnswerPlan, type FixtureModel, fixtureModels } from '../testing/models.js';
import { CategoriseElement, categoriseElement } from './element.js';
import { categoriseManifest } from './manifest.js';
import type { CategoriseComponent } from './testing/driver.js';
import { categoriseUiMessages } from './ui-messages.js';

const engine = conformanceEngine();
const registrations = [categoriseElement];
const models = (await fixtureModels()).filter((m) =>
  m.components.some((c) => c.tag === categoriseManifest.tag),
);
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;
const t = (locale: string): Translate => uiTranslator(registrations, locale, categoriseManifest.messages);

beforeAll(async () => {
  if (!customElements.get(categoriseManifest.tag))
    customElements.define(categoriseManifest.tag, CategoriseElement);
  // Wide and tall enough for a 768px canvas: pointer and touch input must land inside the test frame.
  await page.viewport(1100, 1600);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

interface Mounted {
  readonly model: FixtureModel;
  readonly component: CategoriseComponent;
  readonly element: CategoriseElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly start: HTMLButtonElement;
  readonly announced: string[];
  relocalize(locale: string): Promise<void>;
}

/** The fixture's view element in a `width` px canvas with the content language, attached like a player does. */
async function mount(
  model: FixtureModel,
  options: { locale?: string; theme?: string; width?: number; seed?: string | null } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const source = template.content.querySelector('astl-categorise');
  if (source === null) throw new Error(`${model.name}: no <astl-categorise>`);
  const element = document.importNode(source, true) as CategoriseElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  const attach = (locale: string) =>
    element.attach(
      elementContext(
        registrations,
        categoriseManifest.tag,
        { locale, number: 0, seed: options.seed ?? null },
        announced,
      ),
    );
  attach(options.locale ?? 'pl');
  const start = document.createElement('button');
  start.textContent = 'Start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.lang = model.metadata.lang;
  container.dir = model.metadata.dir;
  container.style.inlineSize = `${options.width ?? 320}px`;
  container.append(element);
  document.body.append(start, container);
  await element.updateComplete;
  const component = model.components.find((c) => c.tag === categoriseManifest.tag) as CategoriseComponent;
  return {
    model,
    component,
    element,
    root: element.shadowRoot as ShadowRoot,
    container,
    start,
    announced,
    async relocalize(locale) {
      attach(locale);
      await element.updateComplete;
    },
  };
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const lightText = (m: Mounted, id: string) => text(m.element.querySelector(`[id="${id}"]`));
const button = (m: Mounted, id: string) =>
  m.root.querySelector<HTMLButtonElement>(`button.card-button[data-card="${id}"]`) as HTMLButtonElement;
const box = (m: Mounted, id: string) => button(m, id).closest('.card') as HTMLElement;
const zoneOf = (m: Mounted, id: string) => (box(m, id).closest('[data-zone]') as HTMLElement).dataset.zone;
const zone = (m: Mounted, key: string) =>
  m.root.querySelector<HTMLElement>(`[data-zone="${key}"]`) as HTMLElement;
const dropButton = (m: Mounted, key: string) => zone(m, key).querySelector<HTMLButtonElement>('button.drop');
const cardIdByText = (m: Mounted, label: string) =>
  m.component.slots.find((id) => lightText(m, id) === label) as string;
const categoryByText = (m: Mounted, label: string) =>
  m.component.places.find((id) => lightText(m, id) === label) as string;
/** What a place is called: a group has its own name, the places of a Venn diagram are named in the UI's words. */
const nameOf = (m: Mounted, key: string, tr: Translate): string => {
  const place = m.component.places.indexOf(key);
  if (!m.component.venn) return lightText(m, key);
  if (place === 1) return tr('ui.both');
  return place === 3 ? tr('ui.neither') : tr('ui.only', { group: lightText(m, key) });
};
const settled = async (m: Mounted) => {
  await m.element.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
};
const changes = (m: Mounted): ChangeDetail[] => {
  const seen: ChangeDetail[] = [];
  m.element.addEventListener(PlayerEvent.change, (e) => seen.push((e as CustomEvent<ChangeDetail>).detail));
  return seen;
};

interface Expectation {
  readonly answers: Answers;
  readonly feedback: ElementFeedback | null;
  readonly solution: Solution | null;
  readonly disabled: boolean;
}

/** The plan whose answers show the most kinds of card verdict, then the most cards placed. */
function richest(model: FixtureModel): AnswerPlan {
  const playable = model.plans.filter(
    (p) => p.resolved.wellFormed && p.case.page === undefined && Object.keys(p.programmatic).length === 0,
  );
  const cards = model.components.filter((c) => c.tag === categoriseManifest.tag).flatMap((c) => c.slots);
  const rank = (p: AnswerPlan) =>
    new Set(Object.values(engine.grade(model.key, p.sent).slots)).size * 100 +
    cards.filter((card) => p.sent[card] !== undefined).length;
  return playable.reduce((best, p) => (rank(p) > rank(best) ? p : best));
}

function apply(m: Mounted, expectation: Expectation): void {
  m.element.setAnswers(Object.fromEntries(m.element.slotIds.map((id) => [id, ''])));
  m.element.setAnswers(expectation.answers);
  m.element.feedback = expectation.feedback;
  m.element.solution = expectation.solution;
  m.element.disabled = expectation.disabled;
}

/** Everything the element must show for an expectation, in the translator's locale. */
function expectShown(m: Mounted, expectation: Expectation, tr: Translate, at: string): void {
  const { element, root, component } = m;
  const answers = expectation.answers;
  expect(element.getAnswers(), `${at} answers`).toEqual(answers);
  expect(element.units(), `${at} units`).toEqual({
    answered: Object.keys(answers).length,
    total: component.slots.length,
  });
  expect([...element.slotIds], `${at} slot ids in view order`).toEqual(component.slots);
  const words = (key: string) => tr(component.venn ? `${key}.venn` : key);
  expect(text(root.querySelector('.hint')), `${at} hint`).toBe(words('ui.hint'));
  expect(text(root.querySelector('#instructions')), `${at} instructions`).toBe(words('ui.instructions'));
  expect(text(zone(m, '').querySelector('.label')), `${at} unsorted label`).toBe(tr('ui.unsorted'));
  const zones = [...root.querySelectorAll<HTMLElement>('[data-zone]')].map((el) => el.dataset.zone);
  expect(zones, `${at} zones in view order`).toEqual(['', ...component.places]);
  const labels = [...root.querySelectorAll<HTMLSlotElement>('slot[data-category]')].map(
    (slot) => slot.assignedElements()[0]?.id,
  );
  // The two sets are the first and the third place of a Venn diagram.
  const named = component.places.filter((_, i) => !component.venn || i % 2 === 0);
  expect(labels, `${at} names in view order`).toEqual(named);
  expect(root.querySelectorAll('button.drop'), `${at} no drop buttons without a pick`).toHaveLength(0);

  // Where cards are marked one by one, a card left unsorted shows "no answer".
  const unplaced = Object.keys(expectation.feedback?.slots ?? {}).length > 0 ? 'empty' : undefined;
  for (const id of component.slots) {
    const where = `${at} card ${lightText(m, id)}`;
    const answer = answers[id] ?? '';
    const card = box(m, id);
    expect(zoneOf(m, id), `${where} zone`).toBe(answer);
    expect(
      root.querySelector<HTMLSlotElement>(`slot[data-card="${id}"]`)?.assignedElements()[0]?.id,
      `${where} slotted`,
    ).toBe(id);
    expect(button(m, id).disabled, `${where} locked`).toBe(expectation.disabled);
    expect(button(m, id).getAttribute('aria-pressed'), `${where} not picked`).toBe('false');
    const verdict = answer === '' ? unplaced : expectation.feedback?.slots[id];
    if (verdict === undefined) {
      expect(card.dataset.verdict, `${where} no verdict`).toBeUndefined();
    } else {
      expect(card.dataset.verdict, `${where} verdict`).toBe(verdict);
      expect(getComputedStyle(card).borderBlockStartStyle, `${where} border`).toBe(VERDICT_BORDER[verdict]);
      const shown = card.querySelector('.astl-verdict');
      // The edge takes the verdict's colour too (the icon is painted in it), also on locked cards.
      expect(getComputedStyle(card).borderBlockStartColor, `${where} border colour`).toBe(
        getComputedStyle(shown as Element).color,
      );
      expect(shown?.querySelector('svg.astl-verdict-icon'), `${where} icon`).not.toBeNull();
      expect(text(shown?.querySelector('.astl-vh')), `${where} word`).toBe(tr(`verdict.${verdict}`));
      expect(button(m, id).getAttribute('aria-describedby') ?? '', `${where} described`).toContain(
        shown?.querySelector('.astl-vh')?.id ?? '-',
      );
    }
    const correct = expectation.solution?.[id];
    const mark = card.querySelector<HTMLElement>('[part~="solution"]');
    if (correct === undefined || correct === answer) {
      expect(mark, `${where} no solution mark`).toBeNull();
    } else {
      expect(mark?.dataset.category, `${where} solution names the place`).toBe(correct);
      expect(text(mark), `${where} solution text`).toBe(`${words('ui.solution')} ${nameOf(m, correct, tr)}`);
      expect(mark?.querySelector('svg.astl-verdict-icon'), `${where} solution icon`).not.toBeNull();
    }
  }

  const group = root.querySelector<HTMLElement>('.group-verdict');
  const verdict = expectation.feedback?.group ?? null;
  if (verdict === null) expect(group, `${at} no group verdict`).toBeNull();
  else {
    expect(group?.dataset.verdict, `${at} group verdict`).toBe(verdict);
    expect(text(group), `${at} group word`).toBe(tr(`verdict.${verdict}`));
    expect(getComputedStyle(group as Element).borderInlineStartStyle, `${at} group border`).toBe(
      VERDICT_BORDER[verdict],
    );
  }
}

const STATES = ['pristine', 'answered', 'feedback', 'solution', 'disabled', 'edited'] as const;

describe.each(models)('table: $name', (model) => {
  const component = model.components.find((c) => c.tag === categoriseManifest.tag) as CategoriseComponent;
  const plan = richest(model);
  const result = engine.grade(model.key, plan.sent);
  const feedback = feedbackOf(component, result);
  const solution = Object.fromEntries(
    Object.entries(engine.solution(model.key)).filter(([id]) => component.slots.includes(id)),
  );
  const expectations: Record<Exclude<(typeof STATES)[number], 'edited'>, Expectation> = {
    pristine: { answers: {}, feedback: null, solution: null, disabled: false },
    answered: { answers: plan.sent, feedback: null, solution: null, disabled: false },
    feedback: { answers: plan.sent, feedback, solution: null, disabled: false },
    solution: { answers: plan.sent, feedback, solution, disabled: true },
    disabled: { answers: plan.sent, feedback: null, solution: null, disabled: true },
  };
  // A Venn diagram is a list of places at 320 px, a drawing with room for them at 768.
  const widths = component.venn ? [320, 768] : [320];
  const cases = widths.flatMap((width) =>
    STATES.flatMap((state) => TEST_THEMES.map((theme) => ({ state, theme, width }))),
  );

  it.each(cases)(
    '$state, $theme theme: shows it in pl and en, $width px, targets, focus, axe',
    async ({ state, theme, width }) => {
      const m = await mount(model, { locale: 'pl', theme, width });
      let expectation = expectations[state === 'edited' ? 'feedback' : state];
      apply(m, expectation);
      await settled(m);
      if (state === 'edited') {
        // Space picks the first card, ArrowDown chooses the next zone, Enter puts it there.
        const first = m.root.querySelector<HTMLButtonElement>('button.card-button') as HTMLButtonElement;
        const id = first.dataset.card as string;
        first.focus();
        await press(['Space', 'ArrowDown', 'Enter']);
        await settled(m);
        const answers = m.element.getAnswers();
        expect(answers[id] ?? '', 'the edit moved the card').not.toBe(plan.sent[id] ?? '');
        const slots = Object.fromEntries(Object.entries(feedback.slots).filter(([slot]) => slot !== id));
        expectation = { answers, feedback: { slots, group: null }, solution: null, disabled: false };
      }
      for (const locale of ['pl', 'en']) {
        if (locale !== 'pl') await m.relocalize(locale);
        expectShown(m, expectation, t(locale), `${state} ${locale}`);
      }
      expectTargetSizes(m.root, state);
      expectVerdictBordersOnly(m.root, state);
      expectReadableText(m.root, state);
      expectNoOverflow(m.container);
      await expectKeyboardFocusRings(m.start, [m.element]);
      await expectNoSeriousViolations(m.container);
    },
  );
});

/** Trusted mouse input through the DevTools protocol, at the centre of `el` (coordinates of the top page). */
async function mouse(type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', el: Element, dx = 0, dy = 0) {
  const frame = window.frameElement?.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const x = r.x + r.width / 2 + dx + (frame?.x ?? 0);
  const y = r.y + r.height / 2 + dy + (frame?.y ?? 0);
  const buttons = type === 'mouseMoved' ? undefined : 'left';
  await cdp().send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    ...(buttons === undefined ? {} : { button: buttons, clickCount: 1 }),
  });
}

/** Drags card `id` to the middle of `target`, or `dx`, `dy` from it, in a few moves, then releases. */
async function drag(m: Mounted, id: string, target: Element, release = true, dx = 0, dy = 0): Promise<void> {
  const from = button(m, id);
  await mouse('mouseMoved', from);
  await mouse('mousePressed', from);
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  for (const f of [0.1, 0.4, 0.7, 1]) {
    const x = ax + (b.x + b.width / 2 + dx - ax) * f;
    const y = ay + (b.y + b.height / 2 + dy - ay) * f;
    await cdp().send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: x + (window.frameElement?.getBoundingClientRect().x ?? 0),
      y: y + (window.frameElement?.getBoundingClientRect().y ?? 0),
      button: 'left',
      buttons: 1,
    });
  }
  if (release) await mouse('mouseReleased', target, dx, dy);
  await settled(m);
}

describe('keyboard pick and place (UI pl, content en)', () => {
  it('Space on "Sparrow", arrow to "Birds", Enter: placed without pointer events, announced "3 z 6"', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl', width: 768 });
    const seen = changes(m);
    const pointer: string[] = [];
    for (const type of ['pointerdown', 'mousedown'])
      m.container.addEventListener(type, () => pointer.push(type), true);
    const [eagle, trout, sparrow] = ['Eagle', 'Trout', 'Sparrow'].map((n) => cardIdByText(m, n));
    const [birds, fish] = ['Birds', 'Fish'].map((n) => categoryByText(m, n));
    m.element.setAnswers({ [eagle as string]: birds as string, [trout as string]: fish as string });
    await settled(m);
    m.start.focus();
    await userEvent.tab();
    // Tab through the unsorted cards to Sparrow.
    for (let i = 0; i < 6 && deepActiveElement() !== button(m, sparrow as string); i++) await userEvent.tab();
    expect(deepActiveElement()).toBe(button(m, sparrow as string));

    await userEvent.keyboard(' ');
    expect(button(m, sparrow as string).getAttribute('aria-pressed')).toBe('true');
    expect(m.announced.at(-1)).toBe(
      'Podniesiono „Sparrow”. Wybierz grupę strzałkami i naciśnij Enter albo użyj przycisku „Połóż tutaj”.',
    );
    await userEvent.keyboard('{ArrowDown}');
    expect(zone(m, birds as string).hasAttribute('data-target')).toBe(true);
    expect(m.announced.at(-1)).toBe('„Birds”, 1 karta');
    const pile = m.component.slots.filter((id) => !(id in m.element.getAnswers()));
    const following = pile[pile.indexOf(sparrow as string) + 1] ?? (sparrow as string);
    await userEvent.keyboard('{Enter}');
    await settled(m);

    expect(zoneOf(m, sparrow as string)).toBe(birds);
    expect(m.announced.at(-1)).toBe('Umieszczono „Sparrow” w grupie „Birds”, 3 z 6');
    expect(seen).toEqual([{ answers: { [sparrow as string]: birds } }]);
    expect(pointer).toEqual([]);
    // Focus goes on through the pile: the card that took Sparrow's place.
    expect(deepActiveElement()).toBe(button(m, following));
    expect(m.root.querySelectorAll('button.drop')).toHaveLength(0);
  });

  it('arrows cycle through the unsorted area and the categories; Escape cancels; Enter on the own zone cancels', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en' });
    const seen = changes(m);
    const [first] = m.component.slots;
    const zones = ['', ...m.component.places];
    button(m, first as string).focus();
    await press(['Space']);
    await settled(m);
    const targets: string[] = [];
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp'] as const) {
      await press([key]);
      await settled(m);
      targets.push(m.root.querySelector<HTMLElement>('[data-target]')?.dataset.zone ?? 'none');
    }
    expect(targets).toEqual([zones[1], zones[2], zones[3], zones[0], zones[3], zones[2]]);
    expect(m.announced.at(-1)).toBe('“Fish”, no cards');
    await press(['Escape']);
    await settled(m);
    expect(button(m, first as string).getAttribute('aria-pressed')).toBe('false');
    expect(m.root.querySelector('[data-target]')).toBeNull();
    expect(m.announced.at(-1)).toBe(`“${lightText(m, first as string)}” stays where it was.`);
    await press(['Enter']);
    await settled(m);
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    expect(seen).toEqual([]);
    expect(m.announced.at(-1)).toBe(`“${lightText(m, first as string)}” stays where it was.`);
  });

  it('puts a placed card back with the cards to sort and keeps focus on it', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl' });
    const seen = changes(m);
    const [id] = m.component.slots;
    const [birds] = m.component.places;
    m.element.setAnswers({ [id as string]: birds as string });
    await settled(m);
    button(m, id as string).focus();
    await press(['Space', 'ArrowUp', 'Enter']);
    await settled(m);
    expect(zoneOf(m, id as string)).toBe('');
    expect(seen).toEqual([{ answers: { [id as string]: '' } }]);
    expect(m.announced.at(-1)).toBe(
      `Odłożono „${lightText(m, id as string)}” z powrotem do kart do posortowania, 0 z 6`,
    );
    expect(deepActiveElement()).toBe(button(m, id as string));
  });

  it('moves a picked card on to the first category with ArrowRight', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl' });
    const [first] = m.component.slots;
    button(m, first as string).focus();
    await press(['Space', 'ArrowRight']);
    await settled(m);
    expect(m.root.querySelector<HTMLElement>('[data-target]')?.dataset.zone).toBe(m.component.places[0]);
  });

  it('puts the card down where it was when focus leaves the task', async () => {
    const m = await mount(byName('categorise-two-groups'), { locale: 'en' });
    const [first] = m.component.slots;
    button(m, first as string).focus();
    await press(['Space']);
    await settled(m);
    expect(m.root.querySelectorAll('button.drop').length).toBeGreaterThan(0);
    m.start.focus();
    await settled(m);
    expect(button(m, first as string).getAttribute('aria-pressed')).toBe('false');
    expect(m.root.querySelectorAll('button.drop')).toHaveLength(0);
  });
});

describe('single pointer: tap a card, then a zone (WCAG 2.5.7)', () => {
  it('picks on a tap, shows "Put here" in the other zones, puts the card on a second tap', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl', width: 768 });
    const seen = changes(m);
    const trout = cardIdByText(m, 'Trout');
    const fish = categoryByText(m, 'Fish');
    await mouse('mousePressed', button(m, trout));
    await mouse('mouseReleased', button(m, trout));
    await settled(m);
    expect(button(m, trout).getAttribute('aria-pressed')).toBe('true');
    const drops = [...m.root.querySelectorAll<HTMLButtonElement>('button.drop')];
    expect(drops.map((d) => d.closest<HTMLElement>('[data-zone]')?.dataset.zone)).toEqual(m.component.places);
    expect(drops.map((d) => [text(d), d.getAttribute('aria-label')])).toEqual(
      m.component.places.map((c) => ['Połóż tutaj', `Połóż tutaj: ${lightText(m, c)}`]),
    );
    await mouse('mousePressed', dropButton(m, fish) as HTMLButtonElement);
    await mouse('mouseReleased', dropButton(m, fish) as HTMLButtonElement);
    await settled(m);
    expect(zoneOf(m, trout)).toBe(fish);
    expect(seen).toEqual([{ answers: { [trout]: fish } }]);
    expect(m.announced.at(-1)).toBe('Umieszczono „Trout” w grupie „Fish”, 1 z 6');
    expect(m.root.querySelectorAll('button.drop')).toHaveLength(0);
  });

  it('also puts the card into a zone tapped anywhere; a second tap on the card puts it down', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [a, b] = m.component.slots as [string, string];
    const [, second] = m.component.places as [string, string];
    await mouse('mousePressed', button(m, a));
    await mouse('mouseReleased', button(m, a));
    await settled(m);
    const label = zone(m, second).querySelector('.label') as Element;
    await mouse('mousePressed', label);
    await mouse('mouseReleased', label);
    await settled(m);
    expect(zoneOf(m, a)).toBe(second);
    await mouse('mousePressed', button(m, b));
    await mouse('mouseReleased', button(m, b));
    await mouse('mousePressed', button(m, b));
    await mouse('mouseReleased', button(m, b));
    await settled(m);
    expect(button(m, b).getAttribute('aria-pressed')).toBe('false');
    expect(zoneOf(m, b)).toBe('');
  });
});

describe('single pointer, touch and outside presses', () => {
  /** A tap through the DevTools protocol: touch start and end at the centre of `el`. */
  async function tap(el: Element): Promise<void> {
    const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    const point = { x: r.x + r.width / 2 + frame.x, y: r.y + r.height / 2 + frame.y };
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  it('taps a card, then a zone, with touch', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [id] = m.component.slots as [string];
    const target = m.component.places[2] as string;
    await tap(button(m, id));
    await settled(m);
    expect(button(m, id).getAttribute('aria-pressed')).toBe('true');
    await tap(zone(m, target).querySelector('.label') as Element);
    await settled(m);
    expect(zoneOf(m, id)).toBe(target);
  });

  it('puts the picked card down on a press outside the task', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const outside = document.createElement('p');
    outside.textContent = 'Somewhere else on the page';
    document.body.append(outside);
    const [id] = m.component.slots as [string];
    await mouse('mousePressed', button(m, id));
    await mouse('mouseReleased', button(m, id));
    await settled(m);
    expect(button(m, id).getAttribute('aria-pressed')).toBe('true');
    await mouse('mousePressed', outside);
    await mouse('mouseReleased', outside);
    await settled(m);
    expect(button(m, id).getAttribute('aria-pressed')).toBe('false');
    expect(m.root.querySelectorAll('button.drop')).toHaveLength(0);
    expect(m.element.getAnswers()).toEqual({});
  });
});

describe('pointer drag', () => {
  it('drags a card onto a category: it follows the pointer, the zone lights up, the drop is announced', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl', width: 768 });
    const seen = changes(m);
    const bat = cardIdByText(m, 'Bat');
    const mammals = categoryByText(m, 'Mammals');
    await drag(m, bat, zone(m, mammals), false);
    expect(box(m, bat).hasAttribute('data-dragging')).toBe(true);
    expect(box(m, bat).style.translate).not.toBe('');
    expect(zone(m, mammals).hasAttribute('data-over')).toBe(true);
    await mouse('mouseReleased', zone(m, mammals));
    await settled(m);
    expect(zoneOf(m, bat)).toBe(mammals);
    expect(box(m, bat).hasAttribute('data-dragging')).toBe(false);
    expect(box(m, bat).style.translate).toBe('');
    // The release is the end of the drag, not a tap: nothing is picked.
    expect(m.root.querySelector('[aria-pressed="true"]')).toBeNull();
    expect(seen).toEqual([{ answers: { [bat]: mammals } }]);
    expect(m.announced.at(-1)).toBe('Umieszczono „Bat” w grupie „Mammals”, 1 z 6');
  });

  it('leaves the card where it was when dropped outside a zone or cancelled with Escape', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const seen = changes(m);
    const [id] = m.component.slots as [string];
    await drag(m, id, m.start);
    expect(zoneOf(m, id)).toBe('');
    await drag(m, id, zone(m, m.component.places[0] as string), false);
    await press(['Escape']);
    await mouse('mouseReleased', zone(m, m.component.places[0] as string));
    await settled(m);
    expect(zoneOf(m, id)).toBe('');
    expect(m.root.querySelector('[aria-pressed="true"]')).toBeNull();
    expect(seen).toEqual([]);
  });

  /** A touch from the middle of `card` to the middle of `target`, after `hold` ms. */
  async function swipe(m: Mounted, id: string, target: Element, hold: number): Promise<void> {
    const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
    const point = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2 + frame.x, y: r.y + r.height / 2 + frame.y };
    };
    const session = cdp();
    const from = point(button(m, id));
    const to = point(target);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await new Promise((resolve) => setTimeout(resolve, hold));
    await settled(m);
    for (const f of [0.2, 0.6, 1]) {
      const p = { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settled(m);
  }

  it('drags with touch after a long press; the page keeps scrolling and zooming otherwise', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [id] = m.component.slots as [string];
    expect(getComputedStyle(button(m, id)).touchAction).toBe('manipulation');
    await swipe(m, id, zone(m, m.component.places[1] as string), 400);
    expect(zoneOf(m, id)).toBe(m.component.places[1]);
    expect(m.announced.at(-1)).toBe(
      `Placed “${lightText(m, id)}” in “${lightText(m, m.component.places[1] as string)}”, 1 of 6`,
    );
  });

  it('a quick swipe that starts on a card neither drags nor picks it', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const seen = changes(m);
    const [id] = m.component.slots as [string];
    await swipe(m, id, zone(m, m.component.places[2] as string), 0);
    expect(zoneOf(m, id)).toBe('');
    expect(m.root.querySelector('[aria-pressed="true"], [data-dragging]')).toBeNull();
    expect(seen).toEqual([]);
  });

  it('keeps a pick and its "Put here" buttons while another card is dragged, then puts the pick down', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [a, b] = m.component.slots as [string, string];
    const target = m.component.places[0] as string;
    await mouse('mousePressed', button(m, a));
    await mouse('mouseReleased', button(m, a));
    await settled(m);
    const drops = m.root.querySelectorAll('button.drop').length;
    expect(drops).toBeGreaterThan(0);
    await drag(m, b, zone(m, target), false);
    expect(m.root.querySelectorAll('button.drop'), 'no layout shift under the dragged card').toHaveLength(
      drops,
    );
    await mouse('mouseReleased', zone(m, target));
    await settled(m);
    expect(zoneOf(m, b)).toBe(target);
    expect(m.root.querySelector('[aria-pressed="true"], button.drop')).toBeNull();
  });
});

describe('robustness', () => {
  it('Escape cancels a pick from a "Put here" button too', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [id] = m.component.slots as [string];
    button(m, id).focus();
    await press(['Space', 'Tab']);
    await settled(m);
    expect(
      deepActiveElement()?.classList.contains('drop') ||
        deepActiveElement()?.classList.contains('card-button'),
    ).toBe(true);
    // Tab to the first "Put here" button.
    for (let i = 0; i < 8 && !deepActiveElement()?.classList.contains('drop'); i++) await press(['Tab']);
    expect(deepActiveElement()?.classList.contains('drop')).toBe(true);
    await press(['Escape']);
    await settled(m);
    expect(button(m, id).getAttribute('aria-pressed')).toBe('false');
    expect(m.root.querySelectorAll('button.drop')).toHaveLength(0);
    expect(m.announced.at(-1)).toBe(`“${lightText(m, id)}” stays where it was.`);
  });

  it('a held Enter puts one card away, it does not run through the pile', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const seen = changes(m);
    const [first, second] = m.component.slots as [string, string];
    button(m, first).focus();
    await press(['Space', 'ArrowDown', 'Enter']);
    await settled(m);
    expect(deepActiveElement()).toBe(button(m, second));
    // Auto-repeated Enter presses arrive at the card that took the place of the first one.
    const session = cdp();
    for (let i = 0; i < 3; i++) {
      await session.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
        text: '\r',
        autoRepeat: true,
      });
    }
    await session.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await settled(m);
    expect(button(m, second).getAttribute('aria-pressed')).toBe('false');
    expect(seen).toHaveLength(1);
  });

  it('leaves Alt, Ctrl and Meta with the arrow keys to the browser', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const [id] = m.component.slots as [string];
    button(m, id).focus();
    await press(['Space']);
    await settled(m);
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowLeft',
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    button(m, id).dispatchEvent(event);
    await settled(m);
    expect(event.defaultPrevented).toBe(false);
    expect(m.root.querySelector('[data-target]')).toBeNull();
  });

  it('ignores a data-zone of the host page around the task', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'en', width: 768 });
    const outer = document.createElement('div');
    outer.dataset.zone = 'kaaaaaaaaaaaaaaaa';
    m.container.replaceWith(outer);
    outer.append(m.container);
    await settled(m);
    const [id] = m.component.slots as [string];
    await mouse('mousePressed', button(m, id));
    await mouse('mouseReleased', button(m, id));
    await settled(m);
    const hint = m.root.querySelector('.hint') as Element;
    await mouse('mousePressed', hint);
    await mouse('mouseReleased', hint);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    expect(zoneOf(m, id)).toBe('');
  });
});

describe('answers, restore and locking', () => {
  it('sets answers without change events; unknown cards are ignored, unknown categories leave the card unsorted', async () => {
    const m = await mount(byName('categorise-animals'));
    const seen = changes(m);
    const [a, b] = m.component.slots as [string, string];
    const [birds] = m.component.places as [string];
    m.element.setAnswers({ [a]: birds, [b]: birds, kunknowncard00000: birds });
    expect(m.element.getAnswers()).toEqual({ [a]: birds, [b]: birds });
    m.element.setAnswers({ [b]: 'kunknowngroup0000', [a]: '' });
    expect(m.element.getAnswers()).toEqual({});
    expect(seen).toEqual([]);
  });

  it('restores a partly sorted state with its order: answers, then the UI state', async () => {
    const model = byName('categorise-animals');
    const m = await mount(model, { locale: 'en' });
    const [a, b, c] = m.component.slots as [string, string, string];
    const [birds, fish] = m.component.places as [string, string];
    // Put c, then a into Birds by keyboard, b into Fish.
    for (const [id, steps] of [
      [c, 1],
      [a, 1],
      [b, 2],
    ] as const) {
      button(m, id).focus();
      await press(['Space', ...Array.from({ length: steps }, () => 'ArrowDown' as const), 'Enter']);
      await settled(m);
    }
    const order = (mounted: Mounted, key: string) =>
      [...zone(mounted, key).querySelectorAll<HTMLElement>('.card')].map((card) => card.dataset.card);
    expect(order(m, birds)).toEqual([c, a]);
    const answers = m.element.getAnswers();
    const ui = m.element.getUiState();
    expect(answers).toEqual({ [c]: birds, [a]: birds, [b]: fish });
    expect(ui).toEqual([c, a, b]);
    document.body.replaceChildren();

    const restored = await mount(model, { locale: 'en' });
    // The player sets the answers first (in any order), then the UI state.
    restored.element.setAnswers({ [a]: birds, [b]: fish, [c]: birds });
    restored.element.setUiState(JSON.parse(JSON.stringify(ui)));
    await settled(restored);
    expect(restored.element.getAnswers()).toEqual(answers);
    expect(order(restored, birds)).toEqual([c, a]);
    expect(restored.element.units()).toEqual({ answered: 3, total: 6 });
    // A UI state from elsewhere changes nothing it cannot apply.
    restored.element.setUiState({ not: 'a list' });
    restored.element.setUiState(['kunknowncard00000', 7]);
    expect(restored.element.getAnswers()).toEqual(answers);
  });

  it('when disabled, keys, taps and drags do nothing and no zone offers a drop', async () => {
    const m = await mount(byName('categorise-animals'), { width: 768 });
    const seen = changes(m);
    const [id] = m.component.slots as [string];
    const target = zone(m, m.component.places[0] as string);
    m.element.disabled = true;
    await settled(m);
    await mouse('mousePressed', button(m, id));
    await mouse('mouseReleased', button(m, id));
    await drag(m, id, target);
    await settled(m);
    expect(button(m, id).disabled).toBe(true);
    expect(m.root.querySelector('[aria-pressed="true"], button.drop, [data-dragging]')).toBeNull();
    expect(seen).toEqual([]);
    expect(m.element.getAnswers()).toEqual({});
  });
});

describe('look and accessibility', () => {
  it.each(TEST_THEMES)('marks the picked card by shape, not only by colour (%s theme)', async (theme) => {
    const m = await mount(byName('categorise-animals'), { theme, width: 768 });
    const [picked, other] = m.component.slots as [string, string];
    button(m, picked).focus();
    await press(['Space']);
    await settled(m);
    const shape = (id: string) => {
      const style = getComputedStyle(box(m, id));
      return {
        icon: box(m, id).querySelector('svg.move') !== null,
        shadow: style.boxShadow.replace(/rgba?\([^)]*\)|#[0-9a-f]+|[a-z]+\(.*?\)/gi, '').trim(),
        bar:
          getComputedStyle(box(m, id), '::before').content === 'none'
            ? '0px'
            : getComputedStyle(box(m, id), '::before').inlineSize,
        weight: getComputedStyle(box(m, id).querySelector('.text') as Element).fontWeight,
      };
    };
    expect(shape(picked).icon).toBe(true);
    expect(shape(other).icon).toBe(false);
    expect(shape(picked).shadow).not.toBe(shape(other).shadow);
    if (theme === 'hc') {
      expect(shape(picked).bar).toBe('6px');
      expect(shape(picked).weight).toBe('700');
    }
    expect(button(m, picked).getAttribute('aria-pressed')).toBe('true');
    await expectNoSeriousViolations(m.container);
  });

  it('respects reduced motion: no transitions', async () => {
    let m = await mount(byName('categorise-animals'));
    const [id] = m.component.slots as [string];
    expect(getComputedStyle(box(m, id)).transitionDuration).not.toMatch(/^0s(, 0s)*$/);
    document.body.replaceChildren();
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    m = await mount(byName('categorise-animals'));
    expect(getComputedStyle(box(m, id)).transitionDuration).toMatch(/^0s(, 0s)*$/);
  });

  it('lays the categories out in one column at 390px and side by side at 760px', async () => {
    const columns = async (width: number) => {
      const m = await mount(byName('categorise-four-groups'), { width });
      const lefts = new Set(
        [...m.root.querySelectorAll('.groups > .zone')].map((z) =>
          Math.round(z.getBoundingClientRect().left),
        ),
      );
      document.body.replaceChildren();
      return lefts.size;
    };
    expect(await columns(390)).toBe(1);
    expect(await columns(760)).toBe(3);
  });

  it('names cards by their text, zones by their category, drop buttons by the zone', async () => {
    const m = await mount(byName('categorise-animals'), { locale: 'pl', width: 768 });
    const sparrow = cardIdByText(m, 'Sparrow');
    const birds = categoryByText(m, 'Birds');
    expect(page.getByRole('button', { name: 'Sparrow', pressed: false, exact: true }).element()).toBe(
      button(m, sparrow),
    );
    expect(page.getByRole('group', { name: 'Birds', exact: true }).element()).toBe(zone(m, birds));
    expect(page.getByRole('group', { name: 'Karty do posortowania', exact: true }).element()).toBe(
      zone(m, ''),
    );
    button(m, sparrow).focus();
    await press(['Space']);
    await settled(m);
    expect(page.getByRole('button', { name: 'Sparrow', pressed: true, exact: true }).element()).toBe(
      button(m, sparrow),
    );
    expect(page.getByRole('button', { name: 'Połóż tutaj: Birds', exact: true }).element()).toBe(
      dropButton(m, birds),
    );
  });

  it('exposes every part of its manifest', async () => {
    const parts = new Set<string>();
    const collect = (from: Mounted) => {
      for (const el of from.root.querySelectorAll('[part]'))
        for (const part of (el.getAttribute('part') ?? '').split(/\s+/)) parts.add(part);
    };
    collect(await mount(byName('categorise-venn')));
    document.body.replaceChildren();
    const m = await mount(byName('categorise-animals'), { width: 768 });
    const model = m.model;
    const plan = richest(model);
    apply(m, {
      answers: plan.sent,
      feedback: feedbackOf(m.component, engine.grade(model.key, plan.sent)),
      solution: engine.solution(model.key),
      disabled: false,
    });
    await settled(m);
    collect(m);
    m.element.setAnswers({ [m.component.slots[0] as string]: '' });
    await settled(m);
    button(m, m.component.slots[0] as string).focus();
    await press(['Space']);
    await settled(m);
    collect(m);
    expect(parts).toEqual(new Set(categoriseManifest.cssParts));
  });

  it('shuffles the cards per attempt with a seed, stable per seed, slot ids in the rendered order', async () => {
    const orders = new Set<string>();
    for (const seed of ['s1', 's2', 's3', 's4', 's5']) {
      const m = await mount(byName('categorise-four-groups'), { seed });
      const shown = [...m.root.querySelectorAll<HTMLElement>('.card')].map((c) => c.dataset.card as string);
      expect([...shown].sort()).toEqual([...m.component.slots].sort());
      expect([...m.element.slotIds]).toEqual(shown);
      document.body.replaceChildren();
      const again = await mount(byName('categorise-four-groups'), { seed });
      expect([...again.element.slotIds]).toEqual(shown);
      document.body.replaceChildren();
      orders.add(shown.join());
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('works outside a player: English, its own live region', async () => {
    const model = byName('categorise-animals');
    const template = document.createElement('template');
    template.innerHTML = model.view;
    const element = document.importNode(
      template.content.querySelector('astl-categorise') as Element,
      true,
    ) as CategoriseElement;
    document.body.append(element);
    await element.updateComplete;
    const root = element.shadowRoot as ShadowRoot;
    expect(text(root.querySelector('.hint'))).toBe('Put each card in its group.');
    const first = root.querySelector<HTMLButtonElement>('button.card-button') as HTMLButtonElement;
    first.focus();
    await press(['Space']);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const live = [...document.body.querySelectorAll('[aria-live="polite"]')].map(text);
    expect(live).toContain(
      `Picked up “${text(element.querySelector(`[id="${first.dataset.card}"]`))}”. Choose a group with the arrow keys and press Enter, or use a “Put here” button.`,
    );
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(categoriseElement).toEqual({
      manifest: categoriseManifest,
      element: CategoriseElement,
      messages: categoriseUiMessages,
    });
    const [en, pl] = categoriseUiMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('the group palette, pictures on cards and the tray', () => {
  const slotOf = (m: Mounted, key: string) => zone(m, key).dataset.palette;
  const edge = (el: Element) => getComputedStyle(el).borderBlockStartColor;
  /** The colour of palette slot `n` in the canvas's theme. */
  const paletteColour = (m: Mounted, n: number) => {
    const probe = document.createElement('span');
    probe.style.color = `var(--astl-palette-${n})`;
    m.container.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  };
  const pictureCard = (m: Mounted, alt: string) =>
    m.component.slots.find(
      (id) => m.element.querySelector(`[id="${id}"] img`)?.getAttribute('alt') === alt,
    ) as string;

  it('Given categories "Ptaki" (palette 3) and "Ryby", When they place "Orzeł" in "Ptaki", Then that card takes palette 3, and unplaced cards show no group colour', async () => {
    const m = await mount(byName('categorise-palette'), { locale: 'pl', width: 768 });
    const [ptaki, ryby] = [categoryByText(m, 'Ptaki'), categoryByText(m, 'Ryby')];
    // "Ryby" names no slot: it takes the first free one.
    expect([slotOf(m, ptaki), slotOf(m, ryby), slotOf(m, '')]).toEqual(['3', '1', undefined]);
    const orzel = cardIdByText(m, 'Orzeł');
    const unsorted = edge(box(m, orzel));
    button(m, orzel).focus();
    await press(['Space', 'ArrowRight', 'Enter']);
    await settled(m);
    expect(zoneOf(m, orzel)).toBe(ptaki);
    expect(edge(box(m, orzel))).toBe(paletteColour(m, 3));
    expect(edge(zone(m, ptaki))).toBe(paletteColour(m, 3));
    // Never colour alone: the group's name stays above its cards.
    const name = zone(m, ptaki).querySelector<HTMLSlotElement>('.label slot')?.assignedElements()[0];
    expect([text(name), (name as HTMLElement | undefined)?.getClientRects().length]).toEqual(['Ptaki', 1]);
    for (const id of m.component.slots.filter((card) => card !== orzel)) {
      expect(zoneOf(m, id)).toBe('');
      expect(getComputedStyle(box(m, id)).getPropertyValue('--astl-group')).toBe('');
      expect(edge(box(m, id))).toBe(unsorted);
    }
  });

  it('gives each group without a palette the next slot no group names, in order', async () => {
    const m = await mount(byName('categorise-palette-six'), { locale: 'en', width: 768 });
    // Named: 8, 2 and 2 again; the others take 1, 3 and 4.
    expect(m.component.places.map((key) => slotOf(m, key))).toEqual(['8', '1', '2', '3', '2', '4']);
  });

  it('names a card that shows only a picture by its alt text, on its button and in announcements', async () => {
    const m = await mount(byName('categorise-picture-only'), { locale: 'pl', width: 768 });
    const orzel = pictureCard(m, 'Orzeł');
    expect(page.getByRole('button', { name: 'Orzeł' }).element()).toBe(button(m, orzel));
    button(m, orzel).focus();
    await press(['Space']);
    await settled(m);
    expect(m.announced.at(-1)).toBe(t('pl')('ui.announce.pick', { card: 'Orzeł' }));
    await press(['ArrowRight', 'Enter']);
    await settled(m);
    expect(m.announced.at(-1)).toBe(
      t('pl')('ui.announce.drop', { card: 'Orzeł', group: 'Ptaki', placed: 1, total: 4 }),
    );
    await expectNoSeriousViolations(m.container);
  });

  it('puts a picked card back with the cards to sort when the student taps their tray', async () => {
    const m = await mount(byName('categorise-palette'), { locale: 'pl', width: 768 });
    const seen = changes(m);
    const [orzel, ptaki] = [cardIdByText(m, 'Orzeł'), categoryByText(m, 'Ptaki')];
    m.element.setAnswers({ [orzel]: ptaki });
    await settled(m);
    await mouse('mousePressed', button(m, orzel));
    await mouse('mouseReleased', button(m, orzel));
    await settled(m);
    expect(button(m, orzel).getAttribute('aria-pressed')).toBe('true');
    const tray = zone(m, '').querySelector('.label') as Element;
    await mouse('mousePressed', tray);
    await mouse('mouseReleased', tray);
    await settled(m);
    expect(zoneOf(m, orzel)).toBe('');
    expect(seen).toEqual([{ answers: { [orzel]: '' } }]);
    expect(m.announced.at(-1)).toBe(t('pl')('ui.announce.unsort', { card: 'Orzeł', placed: 0, total: 4 }));
  });
});

describe('two overlapping sets (variant="venn")', () => {
  const WIDE = 768;
  const PHONE = 390;
  /** The student's view of the planets: Earth and Mars, with a place outside them. */
  const planets = async (width: number, locale = 'pl') => {
    const m = await mount(byName('categorise-venn'), { locale, width });
    const [earth, both, mars, neither] = m.component.places as [string, string, string, string];
    return { m, earth, both, mars, neither };
  };
  const sets = (m: Mounted) => m.root.querySelector('.sets') as HTMLElement;
  /** From the middle of the drawing to 8 px inside one of its corners, where no set reaches. */
  const corner = (m: Mounted, x: -1 | 1, y: -1 | 1): [number, number] => {
    const { width, height } = sets(m).getBoundingClientRect();
    return [x * (width / 2 - 8), y * (height / 2 - 8)];
  };
  const isLit = (m: Mounted) => m.root.querySelector('.sets .lit') !== null;
  const click = async (m: Mounted, el: Element, dx = 0, dy = 0) => {
    await mouse('mousePressed', el, dx, dy);
    await mouse('mouseReleased', el, dx, dy);
    await settled(m);
  };

  it.each([WIDE, PHONE])(
    'Given Earth and Mars, When they put "has a moon" in both and "has oceans" in Earth with the keyboard, Then the cards are there, at %s px',
    async (width) => {
      const { m, earth, both } = await planets(width);
      const [moon, oceans] = [cardIdByText(m, 'has a moon'), cardIdByText(m, 'has oceans')];
      button(m, moon).focus();
      await press(['Space']);
      await settled(m);
      expect(m.announced.at(-1)).toBe(
        'Podniesiono „has a moon”. Wybierz miejsce strzałkami i naciśnij Enter albo użyj przycisku „Połóż tutaj”.',
      );
      const met: (string | undefined)[] = [];
      for (let i = 0; i < 5; i++) {
        await press(['ArrowRight']);
        await settled(m);
        met.push(m.announced.at(-1));
      }
      expect(met, 'the first set, both, the second set, outside, and round').toEqual([
        '„Tylko Earth”, brak kart',
        '„Wspólne”, brak kart',
        '„Tylko Mars”, brak kart',
        '„Poza zbiorami”, brak kart',
        '„Karty do posortowania”, 5 kart',
      ]);
      await press(['ArrowRight', 'ArrowRight', 'Enter']);
      await settled(m);
      expect(m.announced.at(-1)).toBe('Umieszczono „has a moon”: Wspólne, 1 z 5');
      button(m, oceans).focus();
      await press(['Space', 'ArrowDown', 'Enter']);
      await settled(m);
      expect(m.announced.at(-1)).toBe('Umieszczono „has oceans”: Tylko Earth, 2 z 5');
      expect(m.element.getAnswers()).toEqual({ [moon]: both, [oceans]: earth });
      expect([zoneOf(m, moon), zoneOf(m, oceans)]).toEqual([both, earth]);
    },
  );

  it.each([WIDE, PHONE])('names its places and their "Put here" buttons, at %s px', async (width) => {
    const { m, earth, both, mars, neither } = await planets(width);
    await click(m, button(m, cardIdByText(m, 'has a moon')));
    for (const [key, name] of [
      [earth, 'Tylko Earth'],
      [both, 'Wspólne'],
      [mars, 'Tylko Mars'],
      [neither, 'Poza zbiorami'],
    ] as const) {
      expect(page.getByRole('group', { name, exact: true }).element(), name).toBe(zone(m, key));
      const put = page.getByRole('button', { name: `Połóż tutaj: ${name}`, exact: true }).element();
      expect(put, name).toBe(dropButton(m, key));
    }
    const ids = [...m.root.querySelectorAll('[id]')].map((el) => el.id);
    expect(new Set(ids).size, 'no id twice').toBe(ids.length);
    await expectNoSeriousViolations(m.container);
  });

  it('draws two sets over the places at 768 px: a third is common, the names stand in their sets', async () => {
    const { m, earth, both, mars, neither } = await planets(WIDE);
    const drawing = sets(m).getBoundingClientRect();
    const [first, second] = [...m.root.querySelectorAll('.sets .edge')].map((el) =>
      el.getBoundingClientRect(),
    );
    if (first === undefined || second === undefined) throw new Error('no sets');
    expect((first.right - second.left) / drawing.width).toBeCloseTo(0.34, 1);
    const places = [earth, both, mars].map((key) => zone(m, key).getBoundingClientRect());
    const edges = [first.left, second.left, first.right, second.right];
    places.forEach((place, i) => {
      expect(Math.abs(place.left - (edges[i] ?? 0)), `start of place ${i}`).toBeLessThan(4);
      expect(Math.abs(place.right - (edges[i + 1] ?? 0)), `end of place ${i}`).toBeLessThan(4);
    });
    expect(zone(m, neither).getBoundingClientRect().top).toBeGreaterThan(drawing.bottom - 1);
    const label = (key: string) => zone(m, key).querySelector('.label') as HTMLElement;
    expect(text(m.element.querySelector(`[id="${earth}"]`))).toBe('Earth');
    expect(label(earth).querySelector('slot')?.assignedElements()[0]?.id).toBe(earth);
    expect([text(label(both)), text(label(neither))]).toEqual(['Wspólne', 'Poza zbiorami']);
  });

  it('lists the places under the drawing at 390 px, each with a small drawing of its own', async () => {
    const { m, earth, both, mars, neither } = await planets(PHONE);
    const key = m.root.querySelector('.key') as HTMLElement;
    const trays = [earth, both, mars, neither].map((place) => zone(m, place));
    const tops = [key, ...trays].map((el) => el.getBoundingClientRect().top);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(trays.map((el) => el.getBoundingClientRect().width)).size, 'one column').toBe(1);
    expect(trays.map((el) => text(el.querySelector('.label')))).toEqual([
      'Tylko Earth',
      'Wspólne',
      'Tylko Mars',
      'Poza zbiorami',
    ]);
    expect(trays.map((el) => el.querySelectorAll('.icon svg[aria-hidden="true"]').length)).toEqual([
      1, 1, 1, 1,
    ]);
    const names = [...key.querySelectorAll('slot')].map((slot) => text(slot.assignedElements()[0]));
    expect(names).toEqual(['Earth', 'Mars']);
  });

  it('puts a card dragged onto the common part there, and lights the part up', async () => {
    const { m, both } = await planets(WIDE);
    const moon = cardIdByText(m, 'has a moon');
    await drag(m, moon, zone(m, both), false);
    expect(zone(m, both).hasAttribute('data-over')).toBe(true);
    expect(m.root.querySelector('.common .lit'), 'the common part is lit').not.toBeNull();
    await mouse('mouseReleased', zone(m, both));
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [moon]: both });
    expect(isLit(m)).toBe(false);
  });

  it.each(['ltr', 'rtl'])(
    'takes a card dropped in a corner of the frame as outside the sets (%s)',
    async (dir) => {
      const { m, earth, both, mars, neither } = await planets(WIDE);
      m.container.dir = dir;
      await settled(m);
      const start = dir === 'ltr' ? -1 : 1;
      const [star, moon, red] = ['shines with its own light', 'has a moon', 'is called the Red Planet'].map(
        (name) => cardIdByText(m, name),
      ) as [string, string, string];
      await drag(m, star, sets(m), false, ...corner(m, -1, -1));
      expect(zone(m, neither).hasAttribute('data-over')).toBe(true);
      expect(m.root.querySelector('.frame')?.hasAttribute('data-lit')).toBe(true);
      expect(isLit(m), 'no set is lit').toBe(false);
      await mouse('mouseReleased', sets(m), ...corner(m, -1, -1));
      await settled(m);
      await drag(m, moon, sets(m), true, ...corner(m, 1, 1));
      const { width } = sets(m).getBoundingClientRect();
      await drag(m, red, sets(m), true, start * width * 0.4, 40);
      expect(m.element.getAnswers()).toEqual({ [star]: neither, [moon]: neither, [red]: earth });
      await drag(m, moon, sets(m));
      await drag(m, red, sets(m), true, -start * width * 0.4, 40);
      expect(m.element.getAnswers()).toEqual({ [star]: neither, [moon]: both, [red]: mars });
    },
  );

  it('puts a picked card where the drawing is tapped: a corner is outside, or without that place the nearest set', async () => {
    const { m, neither } = await planets(WIDE);
    const star = cardIdByText(m, 'shines with its own light');
    await click(m, button(m, star));
    await click(m, sets(m), ...corner(m, 1, -1));
    expect(m.element.getAnswers()).toEqual({ [star]: neither });
    document.body.replaceChildren();

    const numbers = await mount(byName('categorise-venn-polish'), { width: WIDE });
    const [six] = numbers.component.slots as [string];
    await click(numbers, button(numbers, six));
    await click(numbers, sets(numbers), ...corner(numbers, 1, -1));
    expect(numbers.element.getAnswers()).toEqual({ [six]: numbers.component.places[2] });
  });

  it('keeps the answers, the picked card and its focus when the width takes another layout', async () => {
    const { m, both } = await planets(WIDE);
    const [moon, oceans] = [cardIdByText(m, 'has a moon'), cardIdByText(m, 'has oceans')];
    m.element.setAnswers({ [moon]: both });
    await settled(m);
    button(m, moon).focus();
    await press(['Space']);
    await settled(m);
    m.container.style.inlineSize = `${PHONE}px`;
    await expect.poll(() => m.root.querySelector('.list')).not.toBeNull();
    expect(m.element.getAnswers()).toEqual({ [moon]: both });
    expect(deepActiveElement()).toBe(button(m, moon));
    expect(button(m, moon).getAttribute('aria-pressed')).toBe('true');
    m.container.style.inlineSize = `${WIDE}px`;
    await expect.poll(() => m.root.querySelector('.sets')).not.toBeNull();
    expect(deepActiveElement()).toBe(button(m, moon));
    expect(zoneOf(m, oceans)).toBe('');
  });

  it('shows the place a card would go to in forced colours too', async () => {
    const { m } = await planets(WIDE);
    button(m, cardIdByText(m, 'has a moon')).focus();
    await press(['Space', 'ArrowDown']);
    await settled(m);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const stroke = (part: string) => {
      const style = getComputedStyle(m.root.querySelector(`.sets ${part}`) as Element);
      return { colour: style.stroke, width: Number.parseFloat(style.strokeWidth) };
    };
    expect(stroke('.rim').colour).not.toBe(stroke('.edge').colour);
    expect(stroke('.rim').width).toBeGreaterThan(2 * stroke('.edge').width);
  });
});
