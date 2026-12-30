/**
 * How a help row is laid out, and how a host changes it without a release: "Sprawdź" first, then the hint with its
 * cost, the verdict and the summary last, the DOM in the order shown; a part on every control and text, so a host's
 * own stylesheet orders, spaces or hides them; and `hint-position="top"`, the hint with its question: a "?" in its line
 * (at the end of a block's first line, right after a field), no room taken before a hint shows, the hints given above
 * the block or under the field's line, the DOM and the focus going in the order seen; the "?"'s size and icon from the
 * host's CSS. Sub-tasks keep their rows and boxes in their body.
 */
import { type AttemptPolicy, type CompileResult, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import {
  CONFORMANCE_SALT,
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { trueFalseElement } from '../../../components/src/true-false/element.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { TEST_THEMES } from '../testing/matrix.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, selectElement, trueFalseElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  for (const style of document.head.querySelectorAll('style[data-test]')) style.remove();
});

const engine = conformanceEngine();

/** A fixture in a player, its attributes set before it loads. */
async function mount(
  fixture: string,
  attributes: Readonly<Record<string, string>> = {},
  locale = 'pl',
  policy: AttemptPolicy = PRACTICE_POLICY,
): Promise<AstlPlayer> {
  return mountCompiled(await compileFixture(getFixture(fixture)), attributes, locale, policy);
}

/** A source of this file in a player. */
async function play(source: string, attributes: Readonly<Record<string, string>> = {}): Promise<AstlPlayer> {
  return mountCompiled(
    await engine.compile(source, { salt: CONFORMANCE_SALT }),
    attributes,
    'pl',
    PRACTICE_POLICY,
  );
}

async function mountCompiled(
  compiled: CompileResult,
  attributes: Readonly<Record<string, string>>,
  locale: string,
  policy: AttemptPolicy,
): Promise<AstlPlayer> {
  if (!compiled.ok) throw new Error('does not compile');
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  for (const [name, value] of Object.entries(attributes)) player.setAttribute(name, value);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy,
    checker: localChecker(engine, compiled.key, policy),
    snapshot: null,
  });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-help')];
/** The parts in a row or a top box, in DOM order. */
const parts = (box: Element) =>
  [...box.querySelectorAll('[part]')].map((el) => el.getAttribute('part')).filter((p) => p !== null);
/** A field's buttons: right after it, or after the end of its word where letters or a full stop follow it. */
const markOf = (field: Element) =>
  ((field as { wordEnd?: Element | null }).wordEnd ?? field).nextElementSibling as HTMLElement;
const byPart = (box: ParentNode | null | undefined, name: string) =>
  box?.querySelector<HTMLElement>(`[part~="${name}"]`) ?? null;
const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};
const follows = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('a help row', () => {
  it('goes "Sprawdź", then the hint and its cost, the verdict last; a part on each, in the order shown', async () => {
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    if (row === undefined) throw new Error('no row');
    expect(parts(row)).toEqual(['help-actions', 'check-button', 'hint-offer', 'hint-button help-button']);
    // One group on the question, named as before; no box at its top.
    expect(page.getByRole('group', { name: 'Pomoc do tego pytania', exact: true }).element()).toBe(row);
    expect(root(player).querySelector('.astl-help-top')).toBeNull();
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hints')).not.toBeNull());
    await settle(player);
    // The second hint has a cost, beside its button; the hint given and its label have parts of their own.
    expect(parts(row)).toEqual([
      'help-actions',
      'check-button',
      'hint-offer',
      'hint-button help-button',
      'hint-cost',
      'hints',
      'hint help-note',
      'hint-label help-note-label',
    ]);
    // The row is a flex column (its blocks), its controls a flex row: a host's order, gap and alignment apply.
    expect(getComputedStyle(row).display).toBe('flex');
    expect(getComputedStyle(byPart(row, 'help-actions') as HTMLElement).display).toBe('flex');
    byPart(row, 'check-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'help-feedback')).not.toBeNull());
    await settle(player);
    const order = parts(row);
    expect(order.indexOf('help-feedback')).toBeGreaterThan(order.indexOf('hints'));
    await expectNoSeriousViolations(player);
  });

  it("a host's own stylesheet orders, spaces and hides its controls: the hint before Check, its cost gone", async () => {
    // Wide enough for the row on one line, where the order shows in where things are.
    await page.viewport(1280, 800);
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = `
      astl-player::part(help-actions) { column-gap: 40px; }
      astl-player::part(hint-offer) { order: -1; }
      astl-player::part(hint-cost) { display: none; }
    `;
    document.head.append(style);
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hint-cost')).not.toBeNull());
    await settle(player);
    const hint = (byPart(row, 'hint-button') as HTMLElement).getBoundingClientRect();
    const check = (byPart(row, 'check-button') as HTMLElement).getBoundingClientRect();
    expect(hint.right).toBeLessThan(check.left);
    expect(Math.round(check.left - hint.right)).toBe(40);
    expect(getComputedStyle(byPart(row, 'hint-cost') as HTMLElement).display).toBe('none');
  });

  it("a Check element's row and a page's: the Check first, then a page's hint; the summary last", async () => {
    const player = await mount('gap/gap-help-polish', {}, 'en');
    const shared = rows(player).find((row) => row.dataset.check === 'auto');
    const page = rows(player).find((row) => row.hasAttribute('data-page'));
    if (shared === undefined || page === undefined) throw new Error('no rows');
    expect(parts(shared)).toEqual(['help-actions', 'check-button']);
    expect(parts(page)).toEqual([
      'help-actions',
      'check-button',
      'hint-offer',
      'hint-button help-button',
      'hint-cost',
    ]);
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa' });
    await settle(player);
    byPart(shared, 'check-button')?.click();
    await vi.waitFor(() => expect(byPart(shared, 'check-summary')).not.toBeNull());
    expect(parts(shared)).toEqual(['help-actions', 'check-button', 'check-summary']);
  });
});

/** A worksheet: fields with hints in a list of a task, then a block question in a task of its own. */
const WORKSHEET = `<astl-doc lang="pl"><astl-page id="p1" label="Karta zwierzęcia">
<astl-task id="facts" check>
  <astl-instruction><strong>Uzupełnij</strong> kartę zwierzęcia.</astl-instruction>
  <ul>
    <li><strong>Gromada:</strong> <astl-select id="group"><astl-option id="fish">ryby</astl-option><astl-option id="mammals" correct>ssaki</astl-option><astl-hint>Karmi młode mlekiem.</astl-hint><astl-hint>Tak jak pies i kot.</astl-hint></astl-select></li>
    <li><strong>Pożywienie:</strong> <astl-select id="food"><astl-option id="plants">trawa</astl-option><astl-option id="insects" correct>owady i dżdżownice</astl-option><astl-hint>Szuka go nocą w ziemi.</astl-hint></astl-select></li>
  </ul>
</astl-task>
<astl-task id="sentences">
  <astl-instruction><strong>Oceń</strong> zdania.</astl-instruction>
  <astl-true-false id="statements">
    <astl-statement id="s1" answer="true">Jeż zapada w sen zimowy.</astl-statement>
    <astl-hint><p>Wróć do karty zwierzęcia.</p></astl-hint>
  </astl-true-false>
</astl-task>
</astl-page></astl-doc>`;

/** Sub-tasks with a field and a block question, each with hints, checked by their task. */
const SUBTASKS = `<astl-doc lang="pl"><astl-page id="p1">
<astl-task id="review" check>
  <astl-instruction><strong>Rozwiąż</strong> zadania.</astl-instruction>
  <astl-subtask level="A">
    <p>Jeż przesypia zimę w <astl-select id="nest"><astl-option id="hollow">dziupli</astl-option><astl-option id="leaves" correct>kopcu liści</astl-option><astl-hint>Szuka ciepłego miejsca na ziemi.</astl-hint></astl-select>.</p>
  </astl-subtask>
  <astl-subtask level="B">
    <astl-choice id="diet">
      <astl-prompt>Co jada jeż?</astl-prompt>
      <astl-option id="grass">trawę</astl-option>
      <astl-option id="bugs" correct>owady i dżdżownice</astl-option>
      <astl-hint><p>Szuka jedzenia nocą w ziemi.</p></astl-hint>
    </astl-choice>
  </astl-subtask>
</astl-task>
</astl-page></astl-doc>`;

/** The boxes of the lines a node's text takes, in order. */
const lines = (node: Node | null): DOMRect[] => {
  const range = document.createRange();
  if (node !== null) range.selectNodeContents(node);
  return [...range.getClientRects()].filter((rect) => rect.width > 0);
};
const middle = (rect: DOMRect) => (rect.top + rect.bottom) / 2;
const sheet = (text: string) => {
  const style = document.createElement('style');
  style.dataset.test = '';
  style.textContent = text;
  document.head.append(style);
};

describe('hint-position="top", a block question', () => {
  it('puts its "?" at the end of its first line, which keeps room for it, and takes no room above it; the row keeps Sprawdź', async () => {
    await page.viewport(1280, 800);
    const player = await mount('choice/choice-help', { 'hint-position': 'top' });
    expect(player.hintPosition).toBe('top');
    const question = root(player).querySelector('astl-choice') as HTMLElement;
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    const [row] = rows(player);
    if (row === undefined) throw new Error('no row');
    expect(top.getAttribute('part')).toBe('help-top');
    // Two groups on one question, each with a name of its own: the hints with it, the help in its row.
    expect(page.getByRole('group', { name: 'Podpowiedzi do tego pytania', exact: true }).element()).toBe(top);
    expect(page.getByRole('group', { name: 'Pomoc do tego pytania', exact: true }).element()).toBe(row);
    // Right before the question, and so before its options and its row's Check in the DOM; no room taken.
    expect(top.nextElementSibling).toBe(question);
    expect(follows(question, row)).toBe(true);
    expect(top.getBoundingClientRect().height).toBe(0);
    expect(norm(row.querySelector('button'))).toBe('Sprawdź to pytanie');
    expect(byPart(row, 'hint-button')).toBeNull();
    const button = byPart(top, 'hint-button') as HTMLButtonElement;
    // A round "?", named for screen readers and in its tooltip (`data-tip`, not the browser's own `title`).
    expect(norm(byPart(button, 'hint-icon'))).toBe('?');
    expect(byPart(button, 'hint-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(norm(button.querySelector('.astl-vh'))).toBe('Podpowiedź 1 z 2');
    expect(button.dataset.tip).toBe('Podpowiedź 1 z 2');
    expect(button.hasAttribute('title')).toBe(false);
    const box = button.getBoundingClientRect();
    expect(box.width).toBe(28);
    expect(box.height).toBe(28);
    // At the end of the question's first line, its middle in it, the prompt's words before it.
    const words = lines(question.querySelector('astl-prompt'));
    const first = words[0] as DOMRect;
    expect(Math.abs(box.right - question.getBoundingClientRect().right)).toBeLessThan(2);
    expect(middle(box)).toBeGreaterThan(first.top);
    expect(middle(box)).toBeLessThan(first.bottom);
    expect(Math.max(...words.map((word) => word.right))).toBeLessThanOrEqual(box.left);
    await expectNoSeriousViolations(player);
  });

  it('wraps a long first line before its "?" in a narrow player, and the "?" grows round with larger text', async () => {
    document.documentElement.style.fontSize = '200%';
    try {
      const player = await mount('choice/choice-help', { 'hint-position': 'top' });
      player.style.inlineSize = '320px';
      const question = root(player).querySelector('astl-choice') as HTMLElement;
      // A frame later the narrow player's card reaches its sides (`Narrow players`).
      await vi.waitFor(() => expect(question.getBoundingClientRect().width).toBeGreaterThan(280));
      const box = (byPart(root(player), 'hint-button') as HTMLElement).getBoundingClientRect();
      // 1.75rem of a 32 px root.
      expect(box.width).toBe(56);
      expect(box.height).toBe(56);
      const words = lines(question.querySelector('astl-prompt'));
      expect(words.length).toBeGreaterThan(1);
      expect(Math.max(...words.map((word) => word.right))).toBeLessThanOrEqual(box.left);
      expect(middle(box)).toBeGreaterThan((words[0] as DOMRect).top);
      expect(middle(box)).toBeLessThan((words[0] as DOMRect).bottom);
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });

  it('shows a given hint above it with a "×", what the next one costs and its round button at the note\'s end, the "?" on its first line opening and closing them; the last one takes the focus', async () => {
    await page.viewport(1280, 800);
    const player = await mount('choice/choice-help', { 'hint-position': 'top' });
    const question = root(player).querySelector('astl-choice') as HTMLElement;
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    const toggle = () =>
      top.querySelector<HTMLButtonElement>('.help-corner [part~="hint-button"]') as HTMLButtonElement;
    toggle().click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const note = top.querySelector<HTMLElement>('.help-hints li') as HTMLElement;
    const next = note.querySelector<HTMLButtonElement>('[part~="hint-button"]') as HTMLButtonElement;
    const cost = byPart(top, 'hint-cost') as HTMLElement;
    expect(note.contains(cost)).toBe(true);
    expect(norm(cost)).toBe('Kosztuje 0,25 punktu');
    expect(next.getAttribute('aria-describedby')).toBe(cost.id);
    expect(norm(next.querySelector('.astl-vh'))).toBe('Podpowiedź 2 z 2');
    expect(next.className).toBe(toggle().className);
    // The hint with its "×", what the next one costs and its button, then the "?": the DOM goes as seen.
    expect(parts(top)).toEqual([
      'hints',
      'hint help-note',
      'hint-label help-note-label',
      'hint-close help-close',
      'hint-offer',
      'hint-cost',
      'hint-button help-button',
      'hint-icon help-icon',
      'hint-offer help-offer',
      'hint-button help-button',
      'hint-icon help-icon',
    ]);
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().getAttribute('aria-controls')).toBe((byPart(top, 'hints') as HTMLElement).id);
    const area = question.getBoundingClientRect();
    const given = (byPart(top, 'hints') as HTMLElement).getBoundingClientRect();
    expect(given.bottom).toBeLessThanOrEqual(area.top);
    // In the note, under its text, at its end.
    const text = note.querySelector('.help-content') as HTMLElement;
    expect(next.getBoundingClientRect().top).toBeGreaterThanOrEqual(text.getBoundingClientRect().bottom);
    expect(next.getBoundingClientRect().bottom).toBeLessThanOrEqual(note.getBoundingClientRect().bottom);
    expect(cost.getBoundingClientRect().right).toBeLessThanOrEqual(next.getBoundingClientRect().left);
    const first = lines(question.querySelector('astl-prompt'))[0] as DOMRect;
    expect(middle(toggle().getBoundingClientRect())).toBeGreaterThan(first.top);
    expect(middle(toggle().getBoundingClientRect())).toBeLessThan(first.bottom);
    next.focus();
    next.click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    // The last hint takes the next one's button away: the focus goes to that hint; the "?" stays.
    expect(top.querySelector('.help-hints [part~="hint-button"]')).toBeNull();
    expect(root(player).activeElement).toBe(top.querySelector('.help-hints li:last-child'));
    // The "?" closes them, and the box keeps no room but the "?"'s on the first line.
    toggle().click();
    await settle(player);
    expect((byPart(top, 'hints') as HTMLElement).hidden).toBe(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(top.getBoundingClientRect().height).toBe(0);
    await expectNoSeriousViolations(player);
  });

  it('stands its "i" right after its "?" in its corner once checked, the first line keeping a room for both, and what the first hint costs above the question', async () => {
    await page.viewport(390, 800);
    const player = await play(
      `<astl-doc lang="pl"><astl-page id="p1"><astl-choice id="c1"><astl-prompt>Który wyraz uzasadnia pisownię wyrazu dróżka przez ż, a nie przez rz?</astl-prompt><astl-option id="a" correct>droga</astl-option><astl-option id="b">drzewo</astl-option><astl-hint cost="0.5"><p>Wymień ż na inną głoskę.</p></astl-hint><astl-explanation><p>Ż wymienia się na g: dróżka, droga.</p></astl-explanation></astl-choice></astl-page></astl-doc>`,
      { 'hint-position': 'top' },
    );
    const question = root(player).querySelector('astl-choice') as HTMLElement;
    const top = question.previousElementSibling as HTMLElement;
    const hint = top.querySelector<HTMLElement>('.help-corner [part~="hint-button"]') as HTMLElement;
    // Before the first hint, what it costs goes above the question at its end, over the "?", out of the corner.
    const cost = byPart(top, 'hint-cost') as HTMLElement;
    expect(cost.closest('.help-corner')).toBeNull();
    expect(cost.getBoundingClientRect().bottom).toBeLessThanOrEqual(question.getBoundingClientRect().top);
    expect(Math.abs(cost.getBoundingClientRect().right - hint.getBoundingClientRect().right)).toBeLessThan(2);
    await player.check();
    await settle(player);
    const why = top.querySelector<HTMLElement>('.help-corner [part~="why-button"]') as HTMLElement;
    const [h, w] = [hint, why].map((button) => button.getBoundingClientRect()) as [DOMRect, DOMRect];
    // The "i" right after the "?", their middles on the first line, the prompt's words before both.
    expect(w.left).toBeGreaterThanOrEqual(h.right);
    expect(w.left - h.right).toBeLessThan(8);
    expect(Math.abs(middle(h) - middle(w))).toBeLessThan(1);
    expect(Math.abs(w.right - question.getBoundingClientRect().right)).toBeLessThan(2);
    const words = lines(question.querySelector('astl-prompt'));
    expect(words.length).toBeGreaterThan(1);
    expect(Math.max(...words.map((word) => word.right))).toBeLessThanOrEqual(h.left);
    expect(middle(h)).toBeGreaterThan((words[0] as DOMRect).top);
    expect(middle(h)).toBeLessThan((words[0] as DOMRect).bottom);
    // The DOM, and so the tab order, as seen: the "?", then the "i", then the question.
    expect(parts(top.querySelector('.help-corner') as Element)).toEqual([
      'hint-offer help-offer',
      'hint-button help-button',
      'hint-icon help-icon',
      'why-offer help-offer',
      'why-button help-button',
      'why-icon help-icon',
    ]);
    expect(follows(why, question)).toBe(true);
    await expectNoSeriousViolations(player);
  });

  it('takes its size from --astl-hint-size, at least 24 px, and a bulb for its icon from --astl-hint-icon', async () => {
    sheet('astl-player { --astl-hint-size: 40px; --astl-hint-icon: bulb; }');
    const player = await mount('choice/choice-help', { 'hint-position': 'top' });
    const button = byPart(root(player), 'hint-button') as HTMLButtonElement;
    expect(button.getBoundingClientRect().width).toBe(40);
    const icon = byPart(button, 'hint-icon') as Element;
    expect(icon.localName).toBe('svg');
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(norm(button.querySelector('.astl-vh'))).toBe('Podpowiedź 1 z 2');
    player.style.setProperty('--astl-hint-size', '12px');
    expect(button.getBoundingClientRect().width).toBe(24);
    expect(button.getBoundingClientRect().height).toBe(24);
  });

  it('takes a press on a 44 px square around its "?"; a field\'s "?" in its line takes it on itself', async () => {
    await page.viewport(1280, 800);
    const player = await play(WORKSHEET, { 'hint-position': 'top' });
    /** What a press `d` px right and down of the "?"'s middle reaches. */
    const pressed = (button: HTMLElement, d: number) => {
      const box = button.getBoundingClientRect();
      return root(player).elementFromPoint(box.x + box.width / 2 + d, box.y + box.height / 2 + d);
    };
    const block = byPart(
      root(player).querySelector('.astl-help-top[data-corner]'),
      'hint-button',
    ) as HTMLElement;
    expect(block.getBoundingClientRect().width).toBe(28);
    expect(pressed(block, 21)).toBe(block);
    expect(pressed(block, 23)).not.toBe(block);
    const field = byPart(root(player).querySelector('.astl-help-mark'), 'hint-button') as HTMLElement;
    expect(pressed(field, 9)).toBe(field);
    expect(pressed(field, 15)).not.toBe(field);
  });

  it('puts its "?" at the end of a line of its own above it when its first line is no part of its own', async () => {
    await page.viewport(1280, 800);
    const player = await mount('choice/choice-help');
    const question = root(player).querySelector('astl-choice') as HTMLElement;
    question.shadowRoot?.querySelector('[part~="prompt"]')?.removeAttribute('part');
    player.hintPosition = 'top';
    await settle(player);
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    expect(top.hasAttribute('data-corner')).toBe(false);
    const box = (byPart(top, 'hint-button') as HTMLElement).getBoundingClientRect();
    expect(box.bottom).toBeLessThanOrEqual(question.getBoundingClientRect().top);
    expect(Math.abs(box.right - top.getBoundingClientRect().right)).toBeLessThan(2);
  });
});

/** A question whose second hint its author calls important, then a field whose only one is. */
const LEVELS = `<astl-doc lang="pl"><astl-page id="p1">
<astl-choice id="film">
  <astl-prompt>Film trwa 1 godzinę i 45 minut. Ile to minut?</astl-prompt>
  <astl-option id="a">145</astl-option>
  <astl-option id="b" correct>105</astl-option>
  <astl-hint><p>Ile kwadransów ma godzina?</p></astl-hint>
  <astl-hint importance="key" cost="0.5"><p>Najpierw zamień godziny na minuty.</p></astl-hint>
</astl-choice>
<p>Kwadrans ma <astl-gap id="quarter" answer="15"><astl-hint importance="key">To ćwierć godziny.</astl-hint></astl-gap> minut.</p>
</astl-page></astl-doc>`;

describe('how much a hint matters', () => {
  /** Whether a control or a text is marked as an important hint's, by the parts of its own. */
  const marks = (box: ParentNode | null) =>
    parts(box as Element).filter((part) => part.startsWith('hint') && !/-(offer|cost|icon|star)/.test(part));
  const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));

  it('in a row: the button that offers an important hint says so and has a part of its own, and so do the hint and its label', async () => {
    const player = await play(LEVELS);
    const [row] = rows(player);
    if (row === undefined) throw new Error('no row');
    expect(marks(row)).toEqual(['hint-button help-button']);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hints')).not.toBeNull());
    await settle(player);
    expect(norm(byPart(row, 'hint-button'))).toBe('Ważna podpowiedź 2 z 2');
    expect(marks(row)).toEqual([
      'hint-button help-button hint-button-key',
      'hints',
      'hint help-note',
      'hint-label help-note-label',
    ]);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(row.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    expect(marks(row)).toEqual([
      'hints',
      'hint help-note',
      'hint-label help-note-label',
      'hint help-note hint-key',
      'hint-label help-note-label hint-label-key',
    ]);
    expect([...row.querySelectorAll('[part~="hint-label"]')].map(norm)).toEqual([
      'Podpowiedź 1',
      'Ważna podpowiedź 2',
    ]);
    // Never only seen: the word is read out with it.
    await vi.waitFor(() =>
      expect(live(player)).toBe('Ważna podpowiedź 2: Najpierw zamień godziny na minuty.'),
    );
  });

  it('with the question: the "?" is marked while the hint it offers, or one of those it opens, is important', async () => {
    const player = await play(LEVELS, { 'hint-position': 'top' });
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    const opener = () => top.querySelector<HTMLElement>('.help-corner [part~="hint-button"]') as HTMLElement;
    const key = (el: Element | null | undefined) => el?.getAttribute('part')?.includes('hint-button-key');
    // The first hint is a usual one.
    expect(key(opener())).toBe(false);
    opener().click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const next = top.querySelector<HTMLElement>('.help-next [part~="hint-button"]');
    expect([key(opener()), key(next)]).toEqual([false, true]);
    expect(norm(next?.querySelector('.astl-vh') ?? null)).toBe('Ważna podpowiedź 2 z 2');
    next?.click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    expect(key(opener())).toBe(true);

    // A field's "?", with an important hint alone: marked from the start, and once the hint is there.
    const mark = markOf(root(player).querySelector('astl-gap') as Element);
    const own = () => byPart(mark, 'hint-button');
    expect(key(own())).toBe(true);
    expect(norm(own()?.querySelector('.astl-vh') ?? null)).toBe('Ważna podpowiedź 1 z 1');
    own()?.click();
    await vi.waitFor(() =>
      expect(root(player).querySelector('[data-line] [part~="hint-key"]')).not.toBeNull(),
    );
    expect(key(own())).toBe(true);
  });

  it.each(TEST_THEMES)(
    'stands out without any host CSS, by its edge, its fill and a star, and reads well (%s)',
    async (theme) => {
      const player = await play(LEVELS, { theme });
      const [row, field] = rows(player);
      for (const at of [row, row, field]) {
        const given = at?.querySelectorAll('.help-hints li').length ?? 0;
        byPart(at, 'hint-button')?.click();
        await vi.waitFor(() => expect(at?.querySelectorAll('.help-hints li')).toHaveLength(given + 1));
        await settle(player);
      }
      const [usual, important] = [...(row?.querySelectorAll<HTMLElement>('.help-hints li') ?? [])];
      const look = (note: HTMLElement | undefined) => {
        const { borderTopColor, borderTopStyle } = getComputedStyle(note as HTMLElement);
        return { borderTopColor, borderTopStyle, star: byPart(note, 'hint-star') !== null };
      };
      expect(look(usual).star).toBe(false);
      expect(look(important).star).toBe(true);
      // In high contrast every edge is ink: there the star and the word tell them apart.
      if (theme !== 'hc') expect(look(important).borderTopColor).not.toBe(look(usual).borderTopColor);
      // Dashed, dotted and double edges are for verdicts.
      expect(look(important).borderTopStyle).toBe('solid');
      await expectNoSeriousViolations(player);
    },
  );

  it("a host's own rules per level reach the button, the note and its label, and leave a usual hint alone", async () => {
    sheet(`
      astl-player::part(hint-button-key) { background-color: rgb(1, 2, 3); }
      astl-player::part(hint-key) { background-color: rgb(4, 5, 6); }
      astl-player::part(hint-label-key) { color: rgb(7, 8, 9); }
      astl-player::part(hint-star) { display: none; }
    `);
    const player = await play(LEVELS);
    const [row] = rows(player);
    const ground = (el: HTMLElement | null) => getComputedStyle(el as HTMLElement).backgroundColor;
    expect(ground(byPart(row, 'hint-button'))).not.toBe('rgb(1, 2, 3)');
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hint-button-key')).not.toBeNull());
    await vi.waitFor(() => expect(ground(byPart(row, 'hint-button'))).toBe('rgb(1, 2, 3)'));
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hint-key')).not.toBeNull());
    await settle(player);
    expect(
      [...(row?.querySelectorAll<HTMLElement>('[part~="hint"]') ?? [])].map(
        (note) => ground(note) === 'rgb(4, 5, 6)',
      ),
    ).toEqual([false, true]);
    expect(getComputedStyle(byPart(row, 'hint-label-key') as HTMLElement).color).toBe('rgb(7, 8, 9)');
    expect(getComputedStyle(byPart(row, 'hint-star') as HTMLElement).display).toBe('none');
  });

  it.each([
    ['one level for two hints', 'key'],
    ['a level it does not know', 'normal high'],
  ])('a view that says it wrongly (%s) has usual hints', async (_, value) => {
    const compiled = await engine.compile(LEVELS, { salt: CONFORMANCE_SALT });
    if (!compiled.ok) throw new Error('does not compile');
    const view = compiled.view.replace('hint-importance="normal key"', `hint-importance="${value}"`);
    expect(view).not.toBe(compiled.view);
    const player = await mountCompiled({ ...compiled, view }, {}, 'pl', PRACTICE_POLICY);
    const [row] = rows(player);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hints')).not.toBeNull());
    await settle(player);
    expect(norm(byPart(row, 'hint-button'))).toBe('Podpowiedź 2 z 2');
    expect(byPart(row, 'hint-button-key')).toBeNull();
  });
});

describe('hint-position="top", fields in a line of text', () => {
  it('puts each "?" right after its field, in its line, and takes no room for hints until one shows, under its line', async () => {
    await page.viewport(1280, 800);
    const player = await play(WORKSHEET, { 'hint-position': 'top' });
    const selects = [...root(player).querySelectorAll<HTMLElement>('astl-select')];
    const marks = selects.map((select) => select.nextElementSibling as HTMLElement);
    for (const [i, mark] of marks.entries()) {
      const field = (selects[i] as HTMLElement).getBoundingClientRect();
      const button = byPart(mark, 'hint-button') as HTMLElement;
      expect(mark.classList.contains('astl-help-mark')).toBe(true);
      expect(byPart(mark, 'hint-offer')?.parentElement).toBe(mark);
      expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(field.right);
      expect(middle(button.getBoundingClientRect())).toBeGreaterThan(field.top);
      expect(middle(button.getBoundingClientRect())).toBeLessThan(field.bottom);
    }
    // The DOM, and so the tab order, as seen: a field, its "?", the next field.
    expect(
      follows(selects[0] as Node, marks[0] as Node) && follows(marks[0] as Node, selects[1] as Node),
    ).toBe(true);
    // No box takes room before a hint shows.
    for (const box of root(player).querySelectorAll<HTMLElement>('.astl-help-top'))
      expect(box.getBoundingClientRect().height).toBe(0);
    const item = selects[0]?.closest('li') as HTMLElement;
    const before = item.getBoundingClientRect().height;
    (byPart(marks[0], 'hint-button') as HTMLElement).click();
    await vi.waitFor(() => expect(item.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const box = item.querySelector<HTMLElement>(':scope > .astl-help-top') as HTMLElement;
    expect(page.getByRole('group', { name: 'Podpowiedzi do pola 1', exact: true }).element()).toBe(box);
    expect(box.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      (selects[0] as HTMLElement).getBoundingClientRect().bottom,
    );
    expect(item.getBoundingClientRect().height).toBeGreaterThan(before);
    // The second field keeps its "?" in its line, its box hidden.
    expect(byPart(marks[1], 'hint-button')).not.toBeNull();
    const second = (selects[1] as HTMLElement).closest('li') as HTMLElement;
    expect((second.querySelector('.astl-help-top') as HTMLElement).hidden).toBe(true);
    await expectNoSeriousViolations(player);
  });

  it('keeps each "?" in its field\'s line at any width: the field keeps its room, so the "?" never goes on alone', async () => {
    const player = await play(WORKSHEET, { 'hint-position': 'top' });
    const selects = [...root(player).querySelectorAll<HTMLElement>('astl-select')];
    for (let width = 400; width >= 240; width -= 8) {
      player.style.inlineSize = `${width}px`;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      for (const select of selects) {
        const field = select.getBoundingClientRect();
        const button = (byPart(markOf(select), 'hint-button') as HTMLElement).getBoundingClientRect();
        const line = (select.closest('li') as HTMLElement).getBoundingClientRect();
        expect(middle(button), `${width} px`).toBeGreaterThan(field.top);
        expect(middle(button), `${width} px`).toBeLessThan(field.bottom);
        expect(button.right, `${width} px`).toBeLessThanOrEqual(line.right + 0.5);
      }
    }
  });

  it('a field in a paragraph: its cost after its "?" (the next one\'s in its open box), its hints after the paragraph; a page\'s hint stays in its row', async () => {
    const player = await mount('gap/gap-help-polish', { 'hint-position': 'top' }, 'en');
    const gap = root(player).querySelector('astl-gap') as HTMLElement;
    const mark = markOf(gap);
    const paragraph = gap.closest('p') as HTMLElement;
    const box = paragraph.nextElementSibling as HTMLElement;
    expect(box.getAttribute('aria-label')).toBe('Hints for field 1');
    expect(box.hidden).toBe(true);
    (byPart(mark, 'hint-button') as HTMLElement).click();
    await vi.waitFor(() => expect(box.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    expect(box.hidden).toBe(false);
    expect(parts(mark)).toEqual([
      'hint-offer help-offer',
      'hint-button help-button',
      'hint-icon help-icon',
      'why-offer help-offer',
    ]);
    // The next hint, with what it costs, in the open box under the line.
    expect(norm(byPart(box, 'hint-cost'))).toBe('Costs 0.5 points');
    const pageRow = rows(player).find((row) => row.hasAttribute('data-page'));
    expect(byPart(pageRow, 'hint-button')).not.toBeNull();
  });
});

describe('hint-position="top", in sub-tasks', () => {
  it("keeps a sub-task's rows and boxes in its body, under its question, not beside it", async () => {
    await page.viewport(1280, 800);
    const player = await play(SUBTASKS);
    // In the row, each question's hint: its row a block of the body, as wide as it.
    for (const body of root(player).querySelectorAll<HTMLElement>('.astl-subtask-body')) {
      const row = body.querySelector<HTMLElement>(':scope > .astl-help') as HTMLElement;
      expect(byPart(row, 'hint-button')).not.toBeNull();
      expect(row.getBoundingClientRect().width).toBe(body.getBoundingClientRect().width);
    }
    player.hintPosition = 'top';
    await settle(player);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    expect(choice.previousElementSibling?.classList.contains('astl-help-top')).toBe(true);
    expect(choice.parentElement?.classList.contains('astl-subtask-body')).toBe(true);
    const select = root(player).querySelector('astl-select') as HTMLElement;
    expect(byPart(markOf(select), 'hint-button')).not.toBeNull();
  });
});

describe('hint-position, switched by the host', () => {
  it('switches at once, the hints given moving with it', async () => {
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(row?.querySelectorAll('.help-hints li')).toHaveLength(1));
    player.hintPosition = 'top';
    await settle(player);
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    expect(top.hidden).toBe(false);
    expect(top.querySelectorAll('.help-hints li')).toHaveLength(1);
    expect(row?.querySelector('.help-hints')).toBeNull();
    expect(player.getAttribute('hint-position')).toBe('top');
    player.removeAttribute('hint-position');
    await settle(player);
    expect(top.hidden).toBe(true);
    expect(row?.querySelectorAll('.help-hints li')).toHaveLength(1);
    expect(byPart(row, 'hint-button')).not.toBeNull();
  });
});
