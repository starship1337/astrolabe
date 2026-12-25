/**
 * The editor of a formatted answer in a real player, for what its text's own tests (text.test.ts) cannot see: a real
 * keyboard, a mouse and what is pasted, the focus between the text, its tools and the dock, the whole window, what a
 * screen reader hears, and an answer handed in.
 */
import {
  type AttemptPolicy,
  type Checker,
  MAX_WRITING_LENGTH,
  type PlayerElementApi,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { WRITINGS } from '../../../core/src/testing/writings.js';
import { keyboard, type WithBoard } from '../../../player/src/testing/board.js';
import {
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
} from '../../../player/src/testing/invariants.js';
import { press } from '../matrix/testing/keyboard.js';
import type { Step } from '../testing/driver.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { named } from '../testing/names.js';
import { centre, click, drag, type Point } from '../testing/pointer.js';
import { allSeen, stops } from '../testing/ring.js';
import { longAnswerElement } from './element.js';

beforeAll(() => {
  definePlayer({ elements: [longAnswerElement] });
});
beforeEach(() => page.viewport(1280, 900));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
});

const PROMPT = 'Show that <em>n</em> + <em>n</em> is even.';
const NAME = 'Show that n + n is even.';
const HALF = '$\\frac{1}{2}$';
/** A formula never breaks over lines: this one is wider than a phone. */
const WIDE = 'So $(n-1)^2+n^2+(n+1)^2=n^2-2n+1+n^2+n^2+2n+1=3n^2+2$';

type Answer = HTMLElement &
  Pick<PlayerElementApi, 'openWindow'> & { readonly updateComplete: Promise<unknown> };
interface Mounted {
  readonly player: AstlPlayer;
  readonly submits: SubmitRequest[];
  readonly el: Answer;
  readonly root: ShadowRoot;
}

interface Options {
  readonly tools?: string;
  readonly attrs?: string;
  readonly policy?: AttemptPolicy;
  readonly lang?: string;
  readonly theme?: 'dark' | 'hc';
  /** What an earlier visit left. */
  readonly snapshot?: Snapshot | null;
  /** What comes before the question in the exercise, and after it. */
  readonly around?: readonly [before: string, after: string];
}

async function mount(value = '', options: Options = {}): Promise<Mounted> {
  const { tools = 'format formula', attrs = '', policy = PRACTICE_POLICY, lang = 'en', theme } = options;
  const formatted = tools === '' ? '' : ` tools="${tools}"`;
  const [before, after] = options.around ?? ['', ''];
  const engine = conformanceEngine();
  const compiled = await engine.compile(
    `<astl-doc lang="${lang}">${before}<astl-long-answer id="why"${formatted}${attrs}><astl-prompt>${PROMPT}</astl-prompt></astl-long-answer>${after}</astl-doc>`,
    { salt: 'the same at every visit' },
  );
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const local = localChecker(engine, compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  const player = document.createElement('astl-player');
  player.locale = 'en';
  if (theme !== undefined) player.setAttribute('theme', theme);
  document.body.append(player);
  await player.load({ view: compiled.view, policy, checker, snapshot: options.snapshot ?? null });
  const el = player.shadowRoot?.querySelector('astl-long-answer') as unknown as Answer;
  const at = { player, submits, el, root: el.shadowRoot as ShadowRoot };
  if (value !== '') player.setAnswers({ [el.id]: value });
  await settled(at);
  return at;
}

/** After its render, a measured frame and what that changed. */
async function settled({ player, el }: Pick<Mounted, 'player' | 'el'>): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await player.updateComplete;
    await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  await el.updateComplete;
}

const answer = ({ player, el }: Mounted): string => player.getAnswers()[el.id] ?? '';
const textOf = ({ root }: Mounted): HTMLElement => root.querySelector('.text') as HTMLElement;
const field = ({ root }: Mounted): HTMLInputElement | null => root.querySelector('.formula-input');
const said = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const count = ({ root }: Mounted): string => said(root.querySelector('.count'));
const live = ({ player }: Mounted): string => said(player.shadowRoot?.querySelector('.live'));

const nameOf = (one: Element): string => one.ariaLabel ?? said(one.querySelector('.astl-vh') ?? one);
function button({ root }: Mounted, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find(
    (one) => nameOf(one) === name && one.checkVisibility(),
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
}
const boxOf = ({ root }: Mounted, part: string): DOMRect =>
  (root.querySelector(part) as Element).getBoundingClientRect();
/** What has the focus: a button by its name, the text, the formula field. */
function focus({ root }: Mounted): string | null {
  const active = root.activeElement;
  if (active === null) return null;
  return active.matches('.text') ? 'text' : active.matches('.formula-input') ? 'formula' : nameOf(active);
}

/** Keys pressed one after another, text typed as it is. */
async function type(at: Mounted, ...steps: readonly (Step | string)[]): Promise<void> {
  await press(
    steps.map((step) => (typeof step === 'string' && !(step in NAMED) ? { keys: step } : (step as Step))),
  );
  await settled(at);
}
const NAMED: Partial<Record<string, true>> = {
  Tab: true,
  Enter: true,
  Space: true,
  Escape: true,
  Backspace: true,
  ArrowLeft: true,
  ArrowRight: true,
  ArrowUp: true,
};
/** Keys with others held, one after another, as `userEvent.keyboard` writes them. */
async function keys(at: Mounted, ...pressed: readonly string[]): Promise<void> {
  for (const one of pressed) {
    await userEvent.keyboard(one);
    await settled(at);
  }
}
/** The command key of this computer with another. */
const mod = (key: string): string => `{ControlOrMeta>}${key}{/ControlOrMeta}`;

/** Presses a tool with the mouse. */
async function tool(at: Mounted, name: string): Promise<void> {
  await click(centre(button(at, name)));
  await settled(at);
}

/** Where a piece of the text is. */
function rangeOf(at: Mounted, piece: string): Range {
  const walker = document.createTreeWalker(textOf(at), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const start = node.textContent?.indexOf(piece) ?? -1;
    if (start < 0) continue;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + piece.length);
    return range;
  }
  throw new Error(`no "${piece}" in the text`);
}
/** The focus in the text, the caret where it was: in a new one after all of it. */
async function enter(at: Mounted): Promise<void> {
  at.el.focus();
  await settled(at);
}
/** Selects a piece of the text, or puts the caret after it, the focus in the text. */
async function select(at: Mounted, piece: string, after = false): Promise<void> {
  await enter(at);
  const { startContainer, startOffset, endOffset } = rangeOf(at, piece);
  getSelection()?.setBaseAndExtent(
    startContainer,
    after ? endOffset : startOffset,
    startContainer,
    endOffset,
  );
  await settled(at);
}
/** The point in front of a piece of the text, on its line. */
function before(at: Mounted, piece: string): Point {
  const { x, y, height } = rangeOf(at, piece).getBoundingClientRect();
  return { x: x + 1, y: y + height / 2 };
}

describe('an answer', () => {
  it('is what is written, with what the keys and the tools make of it', async () => {
    const at = await mount();
    await click(centre(textOf(at)));
    await settled(at);
    expect([focus(at), answer(at), textOf(at).matches('.blank')]).toEqual(['text', '', true]);
    await type(at, 'It is ');
    await keys(at, mod('b'));
    await type(at, 'even');
    await keys(at, mod('b'));
    await type(at, ':', 'Enter', '* once', 'Enter', 'twice', 'Enter', 'Enter');
    await tool(at, 'Formulas and calculations');
    await type(at, 'n+n=2n', 'Escape');
    await tool(at, 'Italic');
    await type(at, ' so');
    expect(answer(at)).toBe('It is **even**:\n* once\n* twice\n$n+n=2n$ *so*');
    expect([focus(at), count(at)]).toEqual(['text', '6 words']);
  });

  it.each(Object.entries(WRITINGS))(
    '%s stands handed in just as it stood while it was written',
    async (_, value) => {
      const at = await mount(value);
      const shown = (): unknown[] => {
        const box = textOf(at).getBoundingClientRect();
        const lines = [...textOf(at).querySelectorAll('p, li:not(:has(p))')].map((line) => {
          const { x, y, width, height } = line.getBoundingClientRect();
          return [said(line), ...[x - box.x, y - box.y, width, height].map(Math.round)];
        });
        return [Math.round(box.width), ...lines];
      };
      const written = shown();
      expect([answer(at), count(at) !== '']).toEqual([value, true]);
      await at.player.submit();
      await settled(at);
      expect(at.root.querySelector('.written')).not.toBeNull();
      expect(shown()).toEqual(written);
    },
  );

  it('from outside takes the place of what was there, and there is nothing to undo then', async () => {
    const at = await mount();
    await enter(at);
    await type(at, 'My own');
    at.player.setAnswers({ [at.el.id]: WRITINGS.breath });
    await settled(at);
    expect([answer(at), textOf(at).querySelectorAll('li').length]).toEqual([WRITINGS.breath, 2]);
    expect(button(at, 'Undo').ariaDisabled).toBe('true');
    expect(at.player.reset()).toBe(true);
    await settled(at);
    expect([answer(at), said(textOf(at)), textOf(at).matches('.blank')]).toEqual(['', '', true]);
    await enter(at);
    await type(at, 'Mine');
    expect(answer(at)).toBe('Mine');
  });

  it('is there again after a reload, and goes on at its end', async () => {
    const before = await mount(WRITINGS.breath);
    const shown = textOf(before).innerHTML;
    const snapshot = before.player.getSnapshot();
    document.body.replaceChildren();
    const at = await mount('', { snapshot });
    expect([answer(at), textOf(at).innerHTML]).toEqual([WRITINGS.breath, shown]);
    expect(button(at, 'Undo').ariaDisabled).toBe('true');
    await enter(at);
    await type(at, ' Tak!');
    expect(answer(at)).toBe(`${WRITINGS.breath} Tak!`);
  });

  it('goes on where the mouse puts the caret, in an empty line too', async () => {
    const at = await mount('One\n\nTwo');
    const line = (n: number): Element => textOf(at).children[n] as Element;
    await click(centre(line(1)));
    await type(at, 'x');
    expect([focus(at), answer(at)]).toEqual(['text', 'One\nx\nTwo']);
    await click(before(at, 'Two'));
    await type(at, '(', 'Enter');
    // Far behind the end of a line: at its end.
    await click(centre(line(1)));
    await type(at, '!');
    expect(answer(at)).toBe('One\nx!\n(\nTwo');
  });

  it('takes several lines that come at once', async () => {
    const at = await mount('One');
    await enter(at);
    await type(at, { text: ' two\nthree\n\nfour' }, '!');
    expect(answer(at)).toBe('One two\nthree\n\nfour!');
  });

  it('takes what a keyboard composes', async () => {
    const at = await mount('A ');
    await enter(at);
    for (const text of ['z', 'zo', 'żó'])
      await cdp().send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      });
    await press([{ text: 'żółw' }]);
    await settled(at);
    await type(at, ' ok');
    expect([answer(at), said(textOf(at))]).toEqual(['A żółw ok', 'A żółw ok']);
  });

  it('takes no more than fits, says so, and goes on once something is deleted', async () => {
    const at = await mount('x'.repeat(MAX_WRITING_LENGTH - 3));
    await enter(at);
    const notice = (): string => said(at.root.querySelector('.notice'));
    await type(at, 'abc');
    expect([answer(at).length, notice()]).toEqual([MAX_WRITING_LENGTH, '']);
    await type(at, 'def');
    const full = 'There is no more room in this answer. Delete something you do not need.';
    expect([answer(at).slice(-4), textOf(at).textContent?.slice(-4), notice()]).toEqual([
      'xabc',
      'xabc',
      full,
    ]);
    await vi.waitFor(() => expect(live(at)).toBe(full));
    await type(at, 'Backspace');
    expect([answer(at).length, notice()]).toEqual([MAX_WRITING_LENGTH - 1, '']);
    await type(at, 'de');
    expect([answer(at).slice(-4), notice()]).toEqual(['xabd', full]);
    // It is about this answer, not about one that takes its place.
    at.player.setAnswers({ [at.el.id]: 'Short.' });
    await settled(at);
    expect([answer(at), notice()]).toEqual(['Short.', '']);
  });
});

describe('a formula in the text', () => {
  it('is one letter to the arrow keys, says what it is, and Enter opens it', async () => {
    const at = await mount(`Half: ${HALF} left`);
    await select(at, 'Half: ', true);
    await type(at, 'ArrowRight');
    expect(at.root.querySelector('.ProseMirror-selectednode')?.className).toContain('formula');
    await vi.waitFor(() => expect(live(at)).toBe('Formula 1/2. Enter opens it.'));
    await type(at, 'Enter');
    expect([focus(at), field(at)?.value]).toEqual(['formula', '1/2']);
    await type(at, '+1');
    expect(answer(at)).toBe('Half: $\\frac{1}{2}+1$ left');
    await type(at, 'Escape', '!');
    expect([focus(at), field(at), answer(at)]).toEqual(['text', null, 'Half: $\\frac{1}{2}+1$! left']);
    await type(at, 'ArrowLeft', 'Backspace');
    expect(answer(at)).toBe('Half: ! left');
  });

  it('opens under the mouse, and a click in the text ends it', async () => {
    const at = await mount(`Half: ${HALF} left, one: $x$`);
    const formulas = (): Element[] => [...textOf(at).querySelectorAll('.formula')];
    await click(centre(formulas()[0] as Element));
    await settled(at);
    expect([focus(at), field(at)?.value]).toEqual(['formula', '1/2']);
    // Another one, and that one twice more, as a double and a triple click: it stays open.
    for (let i = 0; i < 3; i++) {
      await click(centre(formulas()[1] as Element));
      await settled(at);
      expect([focus(at), field(at)?.value], `click ${i + 1}`).toEqual(['formula', 'x']);
    }
    await type(at, '^2');
    expect([focus(at), answer(at)]).toEqual(['formula', `Half: ${HALF} left, one: $x^{2}$`]);
    // Nor does the caret move in its field.
    await type(at, 'ArrowLeft');
    await click(centre(formulas()[1] as Element));
    await settled(at);
    await type(at, '1');
    expect([focus(at), answer(at)]).toEqual(['formula', `Half: ${HALF} left, one: $x^{12}$`]);
    await click(before(at, 'left'));
    await settled(at);
    await type(at, 'is ');
    expect([focus(at), field(at), answer(at)]).toEqual([
      'text',
      null,
      `Half: ${HALF} is left, one: $x^{12}$`,
    ]);
  });

  it('is selected with the text around it, and typed over', async () => {
    const at = await mount(`Half: ${HALF} left`);
    await drag(before(at, 'lf: '), before(at, 'eft'));
    await settled(at);
    await type(at, 'x');
    expect(answer(at)).toBe('Haxeft');
    await keys(at, mod('z'));
    expect(answer(at)).toBe(`Half: ${HALF} left`);
  });

  it('is made of the text selected, in the notation chosen', async () => {
    const at = await mount('Take 1/2 of H2O');
    await select(at, '1/2');
    await tool(at, 'Formulas and calculations');
    expect([focus(at), field(at)?.value, answer(at)]).toEqual(['formula', '1/2', `Take ${HALF} of H2O`]);
    await type(at, 'Escape');
    await select(at, 'H2O');
    await keys(at, mod('e'));
    await tool(at, 'Chemistry notation');
    expect([focus(at), answer(at)]).toEqual(['formula', `Take ${HALF} of $\\ce{H2O}$`]);
    await tool(at, 'Done');
    expect([focus(at), field(at)]).toEqual(['text', null]);
  });

  it.each([
    ['Escape', '{Escape}'],
    ['the command key and Enter', '{ControlOrMeta>}{Enter}{/ControlOrMeta}'],
    ['the command key and E', mod('e')],
  ])('is done with %s, and the text goes on after it', async (_, pressed) => {
    const at = await mount('So ');
    await enter(at);
    await keys(at, mod('e'));
    await type(at, 'x');
    await keys(at, pressed);
    await type(at, '!');
    expect([focus(at), field(at), answer(at)]).toEqual(['text', null, 'So $x$!']);
  });

  it('is done once a tool of the text is pressed, and the text goes on after it with that', async () => {
    const at = await mount();
    await enter(at);
    await keys(at, mod('e'));
    await type(at, 'x');
    await tool(at, 'Bold');
    await type(at, 'a');
    expect([focus(at), field(at), answer(at)]).toEqual(['text', null, '$x$**a**']);
  });

  it('goes with its field where another answer takes the place of this one, and the text has the focus', async () => {
    const at = await mount('So ');
    await enter(at);
    await keys(at, mod('e'));
    await type(at, 'x');
    at.player.setAnswers({ [at.el.id]: 'Other' });
    await settled(at);
    expect([focus(at), field(at)]).toEqual(['text', null]);
    await type(at, '!');
    expect(answer(at)).toBe('Other!');
  });

  it('is in sight over its dock, at the end of a long answer in a low window', async () => {
    await page.viewport(1280, 500);
    const at = await mount(`${'A line.\n'.repeat(40)}Half: ${HALF}`);
    const formula = (): Element => textOf(at).querySelector('.formula') as Element;
    formula().scrollIntoView({ block: 'end' });
    await click(centre(formula()));
    await settled(at);
    const dock = at.root.querySelector('.dock')?.getBoundingClientRect() as DOMRect;
    expect(dock.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
    expect(formula().getBoundingClientRect().bottom).toBeLessThanOrEqual(dock.top);
  });

  it('stays in sight over its dock as that grows: the table of elements is higher than the other signs', async () => {
    await page.viewport(1280, 640);
    const at = await mount(`${'A line.\n'.repeat(40)}Water: $\\ce{H2O}$`);
    const formula = (): Element => textOf(at).querySelector('.formula') as Element;
    formula().scrollIntoView({ block: 'end' });
    await click(centre(formula()));
    await settled(at);
    const before = boxOf(at, '.dock').top;
    await tool(at, 'Elements');
    const { top } = boxOf(at, '.dock');
    expect(top).toBeLessThan(before - 100);
    expect(formula().getBoundingClientRect().bottom).toBeLessThanOrEqual(top);
  });

  it('is moved in the text with the mouse, once it is selected', async () => {
    const at = await mount(`One ${HALF} and two`);
    await select(at, 'One ', true);
    await type(at, 'ArrowRight');
    const line = textOf(at).querySelector('p') as HTMLElement;
    const end = rangeOf(at, 'two').getBoundingClientRect();
    const box = line.getBoundingClientRect();
    await userEvent.dragAndDrop(textOf(at).querySelector('.formula') as Element, line, {
      targetPosition: { x: end.right - box.x + 4, y: end.y + end.height / 2 - box.y },
      // As a hand moves it: in one leap the engine takes the move for a selection.
      steps: 20,
    } as never);
    await settled(at);
    expect([focus(at), answer(at)]).toEqual(['text', `One  and two${HALF}`]);
  });

  it('is done once the focus leaves the dock, with nothing left of an empty one', async () => {
    const at = await mount('So');
    await enter(at);
    await keys(at, mod('e'));
    expect([focus(at), textOf(at).querySelectorAll('.formula').length]).toEqual(['formula', 1]);
    await keys(at, '{Shift>}{Tab}{/Shift}');
    expect([focus(at), textOf(at).querySelector('.formula'), answer(at)]).toEqual(['text', null, 'So']);
    expect(button(at, 'Undo').ariaDisabled).toBe('true');
  });

  it('goes on line by line, and the text goes on after the last one', async () => {
    const at = await mount();
    await enter(at);
    await keys(at, mod('e'));
    expect(textOf(at).matches('.blank'), 'the hint is gone').toBe(false);
    await type(at, '2x=6', 'Enter', 'x=3', 'Enter', 'Enter', 'Done.');
    expect(answer(at)).toBe('$2x=6$\n$x=3$\nDone.');
    expect(focus(at)).toBe('text');
  });

  it('stays the one that is typed when Enter presses a sign of the dock', async () => {
    const at = await mount();
    await enter(at);
    await keys(at, mod('e'));
    button(at, 'Square root').focus();
    await type(at, 'Enter');
    expect([focus(at), textOf(at).querySelectorAll('p').length]).toEqual(['formula', 1]);
    await type(at, '2');
    expect(answer(at)).toBe('$\\sqrt{2}$');
  });
});

describe('the keyboard', () => {
  it('has the tools as one stop, then the text, the count and the way to the whole window', async () => {
    const at = await mount('Ala has a cat');
    await select(at, 'has');
    await keys(at, '{Shift>}{Tab}{/Shift}');
    expect(focus(at)).toBe('Bold');
    await type(at, 'Space');
    expect([answer(at), focus(at), button(at, 'Bold').ariaPressed]).toEqual([
      'Ala **has** a cat',
      'Bold',
      'true',
    ]);
    await type(at, 'ArrowRight', 'Enter');
    expect([answer(at), focus(at)]).toEqual(['Ala ***has*** a cat', 'Italic']);
    await type(at, 'Tab');
    expect(focus(at)).toBe('text');
    await type(at, 'had');
    expect(answer(at)).toBe('Ala ***had*** a cat');
    await type(at, 'Tab');
    expect(focus(at)).toBe('Full window');
  });

  it.each([1280, 320])(
    'is seen at every stop at %ipx, on the page and in the whole window',
    async (width) => {
      await page.viewport(width, 844);
      const at = await mount('Ala has a cat');
      expect(await stops(at.root)).toEqual(allSeen('Bold', 'textbox', 'Full window'));
      button(at, 'Full window').click();
      await settled(at);
      // A text that takes the whole window shows its caret alone.
      const tools = width === 320 ? ['Hide the question', 'Bold'] : ['Hide the question'];
      expect(await stops(at.root)).toEqual({ ...allSeen(...tools), textbox: ['no ring'] });
    },
  );

  it('undoes and does again what was written, and says so', async () => {
    const at = await mount('One');
    await enter(at);
    await type(at, 'Enter', 'two');
    await keys(at, mod('z'));
    expect(answer(at)).toBe('One');
    await vi.waitFor(() => expect(live(at)).toBe('Undone'));
    await keys(at, `{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}`);
    expect(answer(at)).toBe('One\ntwo');
    await vi.waitFor(() => expect(live(at)).toBe('Redone'));
    // From a tool too, where the focus stays while there is one to press.
    button(at, 'Undo').focus();
    await type(at, 'Enter');
    expect([answer(at), button(at, 'Undo').ariaDisabled]).toEqual(['One', 'true']);
    await keys(at, mod('y'));
    expect(answer(at)).toBe('One\ntwo');
  });

  it('turns no page and leaves no answer: the arrow keys and Escape are the text’s', async () => {
    const at = await mount('One', {
      around: [
        '<astl-page id="first" label="First">',
        '</astl-page><astl-page id="second" label="Second"><p>Two</p></astl-page>',
      ],
    });
    await enter(at);
    await type(at, 'ArrowRight', 'ArrowRight', 'Escape', '!');
    expect([at.el.checkVisibility(), focus(at), answer(at)]).toEqual([true, 'text', 'One!']);
  });

  it('goes to the text from the element itself', async () => {
    const at = await mount('One');
    at.el.focus();
    await settled(at);
    await type(at, '!');
    expect([focus(at), answer(at)]).toEqual(['text', 'One!']);
  });
});

describe('the tools', () => {
  it('leave the focus in the text under a mouse', async () => {
    const at = await mount();
    await enter(at);
    await tool(at, 'Numbered list');
    await type(at, 'one', 'Enter');
    await tool(at, 'Bold');
    await type(at, 'two');
    expect([focus(at), answer(at)]).toEqual(['text', '1. one\n2. **two**']);
    expect([button(at, 'Numbered list').ariaPressed, button(at, 'Bulleted list').ariaPressed]).toEqual([
      'true',
      'false',
    ]);
    await tool(at, 'Bulleted list');
    expect(answer(at)).toBe('1. one\n* **two**');
  });

  it('give their place to the notations while a formula is typed on a narrow page', async () => {
    await page.viewport(390, 844);
    const at = await mount();
    await enter(at);
    await keys(at, mod('e'));
    await tool(at, 'Chemistry notation');
    await type(at, 'H2O');
    expect([focus(at), answer(at)]).toEqual(['formula', '$\\ce{H2O}$']);
  });

  it('are those the author gives', async () => {
    const names = ({ root }: Mounted): string[] =>
      [...root.querySelectorAll('[data-row="tools"] .tool')]
        .map(nameOf)
        .filter((name) => !/^(Un|Re)do$/.test(name));
    const at = await mount('So **x** is $x$', { tools: 'formula' });
    expect([names(at), answer(at), said(textOf(at).querySelector('p'))]).toEqual([
      ['Formulas and calculations'],
      'So **x** is $x$',
      expect.stringMatching(/^So x is/),
    ]);
    await keys(at, mod('b'));
    await enter(at);
    await keys(at, mod('a'), mod('b'));
    expect(textOf(at).querySelector('strong')).toBeNull();
    document.body.replaceChildren();
    const plain = await mount('', { tools: 'format' });
    expect(names(plain)).toEqual(['Bold', 'Italic', 'Underline', 'Bulleted list', 'Numbered list']);
    await enter(plain);
    await keys(plain, mod('e'));
    expect(field(plain)).toBeNull();
  });
});

describe('what is pasted', () => {
  async function paste(at: Mounted, html: string | null, plain = 'the plain text'): Promise<void> {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', plain);
    if (html !== null) clipboardData.setData('text/html', html);
    textOf(at).dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    await settled(at);
  }

  const DOCS =
    '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-4f"><p dir="ltr" style="line-height:1.38;">' +
    '<span style="font-size:11pt;font-weight:700;">Bold</span><span style="font-weight:400;"> and </span>' +
    '<span style="font-weight:400;font-style:italic;">slanted</span><span> and </span>' +
    '<span style="text-decoration:underline;text-decoration-skip-ink:none;">under</span></p><ul style="margin-top:0;">' +
    '<li dir="ltr" style="list-style-type:disc;" aria-level="1"><p dir="ltr" role="presentation"><span>one</span></p></li>' +
    '<li dir="ltr" aria-level="1"><p dir="ltr" role="presentation"><span style="font-weight:700">two</span></p></li></ul></b>';
  const WORD =
    '<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style><!-- p.MsoNormal { margin: 0cm; } --></style></head>' +
    '<body lang=PL><!--StartFragment--><p class=MsoNormal><b>Bold</b> and <i>slanted</i><o:p></o:p></p>' +
    '<p class=MsoNormal><u>under</u><o:p></o:p></p><!--EndFragment--></body></html>';

  it.each([
    ['from Google Docs', DOCS, '**Bold** and *slanted* and <u>under</u>\n* one\n* **two**'],
    ['from Word', WORD, '**Bold** and *slanted*\n<u>under</u>'],
    ['with breaks', 'one<br>two<br><br>three<br>', 'one\ntwo\n\nthree'],
    [
      'with breaks in its lines and between them',
      '<p>one<br>two</p><br><p>three<br></p>',
      'one\ntwo\n\nthree',
    ],
    ['with breaks and text around its lines', 'one<br><p>two<br>three</p>four', 'one\ntwo\nthree\nfour'],
    ['from a mail', '<div>one</div><div><br></div><div><b>two<br></b></div>', 'one\n\n**two**'],
    [
      'with a list in a list',
      '<ul><li>one<ul><li>inner</li></ul></li><li>two</li></ul>',
      '* one\n* inner\n* two',
    ],
    [
      'with a table',
      '<table><tr><td>a</td><td><b>b</b></td></tr><tr><td>c</td><td>d</td></tr></table>',
      'a\n**b**\nc\nd',
    ],
    [
      'with a table from Word',
      '<table><tr><td><p>a</p></td><td><p>b<br>c</p></td></tr></table><p>d</p>',
      'a\nb\nc\nd',
    ],
    [
      'with a heading and code',
      '<h2>Title</h2><blockquote>said</blockquote><pre>as\n  is</pre>',
      'Title\nsaid\nas\n  is',
    ],
  ])('%s keeps the lines, the lists and the marks there are tools for', async (_, html, value) => {
    const at = await mount();
    await enter(at);
    await paste(at, html);
    expect(answer(at)).toBe(value);
    document.body.replaceChildren();
    const plain = await mount('', { tools: 'formula' });
    await enter(plain);
    await paste(plain, html);
    expect(answer(plain)).toBe(value.replace(/^\* |\*|<\/?u>/gm, ''));
  });

  it('brings no picture, link or script with it', async () => {
    const at = await mount();
    await enter(at);
    const page = 'https://pictures.invalid/a.png';
    await paste(
      at,
      `<p>See <a href="https://example.com/">this</a><img src="${page}" onerror="globalThis.pasted = 1">` +
        '<script>globalThis.pasted = 1</script><iframe src="about:blank"></iframe>.</p>',
    );
    expect(answer(at)).toBe('See this.');
    expect(textOf(at).querySelector('a, img:not(.ProseMirror-separator), script, iframe')).toBeNull();
    expect((globalThis as { pasted?: number }).pasted).toBeUndefined();
    expect(performance.getEntriesByName(page)).toEqual([]);
  });

  it('is text as it is where there is only text', async () => {
    const at = await mount('Before ');
    await enter(at);
    await paste(at, null, 'one\r\n\r\n* two\n<b>three</b> $4');
    expect(answer(at)).toBe('Before one\n\n\\* two\n<b>three</b> \\$4');
    // With the marks of the text it goes into.
    document.body.replaceChildren();
    const bold = await mount('**one**');
    await enter(bold);
    await paste(bold, null, ' two');
    expect(answer(bold)).toBe('**one two**');
  });

  it.each([
    ['plain text', null],
    ['HTML', '<p>two</p><p>three</p>'],
  ])('into a list is items of it, from %s', async (_, html) => {
    const at = await mount('1. one, \n2. end');
    await select(at, 'one, ', true);
    await paste(at, html, 'two\nthree');
    expect(answer(at)).toBe('1. one, two\n2. three\n3. end');
  });

  it('brings a formula of the question or of another page as a formula', async () => {
    const math =
      '<math aria-label="1/2 + x²"><mfrac><mn>1</mn><mn>2</mn></mfrac><mo>+</mo><msup><mi>x</mi><mn>2</mn></msup></math>';
    const page =
      '<math><semantics><msup><mi>a</mi><mn>2</mn></msup><annotation encoding="application/x-tex">a^2</annotation></semantics></math>';
    const at = await mount();
    await enter(at);
    await paste(at, `<p>So ${math} and ${page}.</p>`);
    expect(answer(at)).toBe('So $\\frac{1}{2}+x^{2}$ and $a^{2}$.');
    document.body.replaceChildren();
    const words = await mount('', { tools: 'format' });
    await enter(words);
    await paste(words, `<p>So ${math}.</p>`);
    expect(answer(words)).toBe('So 1/2 + x^2.');
  });

  /** What is selected, copied. */
  function copied(at: Mounted): { readonly html: string; readonly plain: string } {
    const clipboardData = new DataTransfer();
    textOf(at).dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
    return { html: clipboardData.getData('text/html'), plain: clipboardData.getData('text/plain') };
  }

  it('from a line of an answer goes on in the line it is put in: a word of a list, a formula alone', async () => {
    const at = await mount(`* one ${HALF}\n* two\n\nend`);
    await select(at, 'one');
    const word = copied(at);
    await select(at, 'one ', true);
    await type(at, 'ArrowRight');
    const formula = copied(at);
    expect([word.plain, formula.plain]).toEqual(['one', '1/2']);
    // At the beginning of a line with something in it, and in one with nothing.
    await click(before(at, 'end'));
    await settled(at);
    await paste(at, word.html);
    await paste(at, formula.html);
    await type(at, 'ArrowUp');
    await new Promise((resolve) => setTimeout(resolve, 80));
    await paste(at, word.html);
    expect(answer(at)).toBe(`* one ${HALF}\n* two\none\none${HALF}end`);
  });

  it('from an answer is what was copied there, formulas too', async () => {
    const at = await mount(`Half: ${HALF}\n* **one**\n* two`);
    await enter(at);
    await keys(at, mod('a'));
    const { html, plain } = copied(at);
    expect(plain).toBe('Half: 1/2\none\ntwo');
    document.body.replaceChildren();
    const other = await mount();
    await enter(other);
    await paste(other, html);
    expect(answer(other)).toBe(`Half: ${HALF}\n* **one**\n* two`);
    document.body.replaceChildren();
    const words = await mount('', { tools: 'format' });
    await enter(words);
    await paste(words, html);
    expect(answer(words)).toBe('Half: 1/2\n* **one**\n* two');
  });
});

describe('how much is written', () => {
  it('is said once typing pauses, of as many words as the author asks for', async () => {
    const at = await mount('', { attrs: ' minwords="4"' });
    await enter(at);
    await type(at, 'Ala has a');
    expect([count(at), live(at)]).toEqual(['3 of 4 words', '']);
    const described = textOf(at).getAttribute('aria-describedby') ?? '';
    expect(said(at.root.getElementById(described))).toBe('3 of 4 words');
    await vi.waitFor(() => expect(live(at)).toBe('3 of 4 words'), { timeout: 3000 });
    await type(at, ' cat');
    expect([count(at), at.root.querySelector('.count .icon') !== null]).toEqual([
      '4 words4 words, enough',
      true,
    ]);
    await vi.waitFor(() => expect(live(at)).toBe('4 words, enough'), { timeout: 3000 });
  });

  it('is not said any more to who has gone on meanwhile', async () => {
    const at = await mount('', { attrs: ' minwords="4"' });
    await enter(at);
    await type(at, 'Ala has a', 'Tab');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect([count(at), live(at), focus(at)]).toEqual(['3 of 4 words', '', 'Full window']);
  });

  it('is only shown where the author asks for nothing', async () => {
    const at = await mount();
    await enter(at);
    await type(at, 'One word more');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect([count(at), live(at)]).toEqual(['3 words', '']);
  });

  it('is not shown where there is no word and the author asks for none: a calculation', async () => {
    const at = await mount('', { policy: TEST_POLICY });
    const whole = () => at.root.querySelector('[data-row="window"]')?.getBoundingClientRect().right;
    const end = whole();
    await enter(at);
    await keys(at, mod('e'));
    await type(at, 'd=26', 'Escape');
    expect([answer(at), count(at), whole()]).toEqual(['$d=26$', '', end]);
    await at.player.submit();
    await settled(at);
    expect(at.root.querySelector('.foot')).toBeNull();
  });
});

describe('the question', () => {
  it('names the text on the page and in the whole window, where it hides', async () => {
    const at = await mount('One');
    const prompt = at.el.querySelector('astl-prompt') as HTMLElement;
    expect(await named('textbox')).toEqual([NAME]);
    await tool(at, 'Full window');
    expect([await named('textbox'), await named('dialog'), prompt.checkVisibility()]).toEqual([
      [NAME],
      [NAME],
      true,
    ]);
    await tool(at, 'Hide the question');
    expect([await named('textbox'), await named('dialog'), prompt.checkVisibility()]).toEqual([
      [NAME],
      [NAME],
      false,
    ]);
    await tool(at, 'Done');
    expect([await named('textbox'), prompt.checkVisibility()]).toEqual([[NAME], true]);
  });
});

describe('the whole window', () => {
  it('goes on where the caret was, and so does the page after it', async () => {
    const at = await mount('Ala has a cat');
    await select(at, 'has', true);
    await tool(at, 'Full window');
    expect([at.root.querySelector('dialog.window')?.matches(':modal'), focus(at)]).toEqual([true, 'text']);
    await type(at, ' got');
    expect(answer(at)).toBe('Ala has got a cat');
    await type(at, 'Escape');
    expect([at.root.querySelector('dialog.window'), focus(at)]).toEqual([null, 'Full window']);
    await keys(at, '{Shift>}{Tab}{/Shift}');
    await type(at, ' to');
    expect(answer(at)).toBe('Ala has got to a cat');
  });

  it('keeps a formula open from the page to the window, and when the window turns', async () => {
    await page.viewport(390, 844);
    const at = await mount('So ');
    await enter(at);
    await keys(at, mod('e'));
    await type(at, '1/2');
    await tool(at, 'Full window');
    expect([focus(at), field(at)?.value]).toEqual(['formula', '1/2']);
    await page.viewport(844, 390);
    await settled(at);
    await type(at, '+1');
    await page.viewport(390, 844);
    await settled(at);
    await type(at, '+2');
    expect([focus(at), answer(at)]).toEqual(['formula', 'So $\\frac{1}{2}+1+2$']);
    // Escape ends the formula first, then the window.
    await type(at, 'Escape');
    expect([focus(at), at.root.querySelector('dialog.window') !== null]).toEqual(['text', true]);
    await type(at, 'Escape');
    expect(at.root.querySelector('dialog.window')).toBeNull();
  });

  it('on a phone gives its place to the formula while one is typed', async () => {
    await page.viewport(390, 844);
    const at = await mount(`${'A long answer.\n'.repeat(30)}So `);
    at.el.scrollIntoView({ block: 'end' });
    await tool(at, 'Full window');
    const shown = (): boolean[] =>
      ['.strip', '.bar.bottom', '.dock'].map(
        (part) => at.root.querySelector(part)?.checkVisibility() === true,
      );
    expect(shown()).toEqual([true, true, false]);
    await tool(at, 'Formulas and calculations');
    expect([shown(), focus(at)]).toEqual([[false, false, true], 'formula']);
    // All of it: it is the text that scrolls.
    const { clientHeight, scrollHeight } = at.root.querySelector('.dock') as HTMLElement;
    expect(scrollHeight).toBe(clientHeight);
    await type(at, 'x', 'Escape');
    expect([shown(), focus(at)]).toEqual([[true, true, false], 'text']);
    expect(answer(at)).toMatch(/So \$x\$$/);
  });

  it('has the question beside the text where there is room, over it where there is none', async () => {
    const at = await mount('One');
    await tool(at, 'Full window');
    const beside = (): boolean[] => {
      const [question, text] = ['.strip', '.page'].map((part) => boxOf(at, part)) as [DOMRect, DOMRect];
      return [question.right <= text.left, question.bottom <= text.top];
    };
    expect(beside()).toEqual([true, false]);
    await page.viewport(900, 800);
    await settled(at);
    expect(beside()).toEqual([false, true]);
    // A page that enlarges itself, as larger text of a host does, has room for less in the same window.
    await page.viewport(1200, 800);
    await settled(at);
    expect(beside()).toEqual([true, false]);
    document.body.style.setProperty('zoom', '1.25');
    await page.viewport(1201, 800);
    await settled(at);
    expect(beside()).toEqual([false, true]);
  });

  it('is as large as the screen in a page that enlarges itself, its tools with it', async () => {
    document.body.style.setProperty('zoom', '1.25');
    await page.viewport(390, 844);
    const at = await mount('One');
    await tool(at, 'Full window');
    const { width, height } = boxOf(at, 'dialog.window');
    expect([width, height, boxOf(at, '.bar.bottom').bottom]).toEqual([390, 844, 844]);
    await page.viewport(1280, 800);
    await settled(at);
    expect([boxOf(at, 'dialog.window').height, boxOf(at, '.foot').bottom]).toEqual([800, 800]);
  });

  it('closes with the formula in it done', async () => {
    const at = await mount('So ');
    await tool(at, 'Full window');
    await tool(at, 'Formulas and calculations');
    await type(at, 'x');
    ([...at.root.querySelectorAll('.bar.top .tool')].at(-1) as HTMLElement).click();
    await at.el.updateComplete;
    // At once: its field does not come up on the page for a moment.
    expect([at.root.querySelector('dialog.window'), at.root.querySelector('.dock')]).toEqual([null, null]);
    await settled(at);
    expect([focus(at), answer(at)]).toEqual(['Full window', 'So $x$']);
  });

  it('closes with an answer handed in, or an element gone from the page', async () => {
    const at = await mount('One');
    await tool(at, 'Full window');
    await at.player.submit();
    await settled(at);
    expect([at.root.querySelector('dialog.window'), said(at.root.querySelector('.written .text'))]).toEqual([
      null,
      'One',
    ]);
    document.body.replaceChildren();
    const other = await mount('One');
    await tool(other, 'Full window');
    const { player } = other;
    player.remove();
    document.body.append(player);
    await settled(other);
    expect(other.root.querySelector('dialog.window')).toBeNull();
    await enter(other);
    await type(other, '!');
    expect(answer(other)).toBe('One!');
  });
});

describe('the whole window, opened by a host', () => {
  it('has the focus in the text, and says when it is closed, whatever closes it', async () => {
    for (const [how, close] of [
      ['its button', (at: Mounted) => tool(at, 'Done')],
      ['Escape', () => userEvent.keyboard('{Escape}')],
      ['a hand-in', (at: Mounted) => at.player.submit()],
      ['its element gone from the page', async (at: Mounted) => at.player.remove()],
    ] as const) {
      const at = await mount('One');
      let closed = 0;
      for (let i = 0; i < 2; i++) void at.el.openWindow?.().then(() => closed++);
      await settled(at);
      expect([at.root.querySelector('dialog.window')?.matches(':modal'), focus(at), closed], how).toEqual([
        true,
        'text',
        0,
      ]);
      await close(at);
      await settled(at);
      expect([at.root.querySelector('dialog.window'), closed], how).toEqual([null, 2]);
      document.body.replaceChildren();
    }
  });

  it('is there only with the editor: not for plain text, nor for an answer handed in', async () => {
    const plain = await mount('One', { tools: '' });
    expect(plain.el.openWindow).toBeNull();
    document.body.replaceChildren();
    const at = await mount('One');
    expect(at.el.openWindow).toBeTypeOf('function');
    await at.player.submit();
    await settled(at);
    expect(at.el.openWindow).toBeNull();
  });
});

describe('handed in', () => {
  it('goes to the teacher as it is, and is shown with nothing to change and no verdict', async () => {
    const at = await mount(WRITINGS.experiment, { policy: TEST_POLICY, attrs: ' minwords="5"' });
    await at.player.submit();
    await settled(at);
    expect(at.submits.map((request) => request.answers)).toEqual([{ [at.el.id]: WRITINGS.experiment }]);
    expect([...at.root.querySelectorAll('button, [contenteditable]')]).toEqual([]);
    expect([await named('group'), at.root.querySelector('.astl-verdict')]).toEqual([
      expect.arrayContaining([NAME]),
      null,
    ]);
    expect([textOf(at).querySelectorAll('li').length, textOf(at).querySelectorAll('math').length]).toEqual([
      3, 1,
    ]);
    expect(count(at)).toMatch(/enough$/);
  });

  it('while a formula is open, has the formula in it', async () => {
    const at = await mount('So ');
    await enter(at);
    await keys(at, mod('e'));
    await type(at, 'x=2');
    await at.player.submit();
    await settled(at);
    expect(at.submits.map((request) => request.answers)).toEqual([{ [at.el.id]: 'So $x=2$' }]);
    expect(field(at)).toBeNull();
  });

  it('with a formula wider than the box, scrolls to its end, with the keyboard too', async () => {
    await page.viewport(390, 844);
    const at = await mount(WIDE, { policy: TEST_POLICY });
    await at.player.submit();
    await settled(at);
    const text = textOf(at);
    const seen = () => [text.scrollWidth > text.clientWidth, getComputedStyle(text).backgroundSize];
    expect(seen()).toEqual([true, '0px 100%, 12px 100%']);
    expect(await stops(at.root)).toEqual(allSeen('div'));
    text.focus();
    await userEvent.keyboard('{ArrowRight}');
    await vi.waitFor(() => expect(text.scrollLeft).toBeGreaterThan(12));
    await vi.waitFor(() => expect(seen()).toEqual([true, '12px 100%, 12px 100%']));
    await expectNoSeriousViolations(at.player);
    // Where it all fits, there is nothing to stop at.
    await page.viewport(1280, 900);
    await settled(at);
    expect(seen()).toEqual([false, '0px 100%, 0px 100%']);
    expect(await stops(at.root)).toEqual({});
  });
});

describe('a worked example', () => {
  it('looks as such an answer does and says what it is, with nothing to write or to count', async () => {
    const at = await mount('', { attrs: ' example="It is **even**.\n* 2n" minwords="5"' });
    expect(said(at.root.querySelector('.written'))).toBe('Example: It is even.2n');
    expect([said(at.root.querySelector('strong')), said(at.root.querySelector('li'))]).toEqual([
      'even',
      '2n',
    ]);
    expect([...at.root.querySelectorAll('.count, .foot, textarea, button, [contenteditable]')]).toEqual([]);
    expect(await named('group')).toEqual(expect.arrayContaining([NAME]));
    expect(answer(at)).toBe('');
  });
});

describe('on the page', () => {
  it('shows a text of another language and direction as that language does, the tools in the page’s', async () => {
    const at = await mount(`أهلا ${HALF}`, { lang: 'ar' });
    const [text, tools] = [textOf(at), at.root.querySelector('.bar') as HTMLElement];
    expect([text.lang, getComputedStyle(text).direction]).toEqual(['ar', 'rtl']);
    expect([getComputedStyle(tools).direction, tools.closest<HTMLElement>('[lang]')?.lang]).toEqual([
      'ltr',
      'en',
    ]);
    const [line, box] = [rangeOf(at, 'أهلا').getBoundingClientRect(), text.getBoundingClientRect()];
    expect(box.right - line.right).toBeLessThan(40);
    await enter(at);
    await type(at, '!');
    expect(answer(at)).toBe(`أهلا ${HALF}!`);
  });

  it('works on a page of the exercise that was hidden when it was made', async () => {
    const at = await mount('', {
      around: [
        '<astl-page id="first" label="First"><p>One</p></astl-page><astl-page id="second" label="Second">',
        '</astl-page>',
      ],
    });
    expect(at.el.checkVisibility()).toBe(false);
    at.player.next();
    await settled(at);
    expect(at.el.checkVisibility()).toBe(true);
    await click(centre(textOf(at)));
    await settled(at);
    await type(at, 'Two');
    expect([answer(at), button(at, 'Numbered list').checkVisibility()]).toEqual(['Two', true]);
  });

  it('prints the question and the answer alone', async () => {
    const at = await mount(WRITINGS.proof);
    await cdp().send('Emulation.setEmulatedMedia', { media: 'print' });
    try {
      expect([...at.root.querySelectorAll('button')].filter((one) => one.checkVisibility())).toEqual([]);
      expect([textOf(at).checkVisibility(), at.el.querySelector('astl-prompt')?.checkVisibility()]).toEqual([
        true,
        true,
      ]);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { media: '' });
    }
  });

  it('keeps the tools and the formula field in sight over a keyboard on the screen', async () => {
    await page.viewport(390, 844);
    const at = await mount(Array.from({ length: 6 }, () => WRITINGS.breath).join('\n'));
    const board = at.root.querySelector('.board') as HTMLElement;
    window.scrollTo(0, scrollY + board.getBoundingClientRect().top + 300);
    await click({ x: 195, y: 420 });
    await settled(at);
    await keys(at, mod('e'));
    expect(focus(at)).toBe('formula');
    await keyboard(at.el as unknown as WithBoard, 40, 400);
    const [bar, dock] = ['.bar', '.dock'].map((one) => at.root.querySelector(one)?.getBoundingClientRect());
    expect([Math.round(bar?.top ?? 0), Math.round(dock?.bottom ?? 0)]).toEqual([40, 440]);
  });
});

describe('is easy to see and to hit', () => {
  const cases: readonly (readonly [string, () => Promise<Mounted>])[] = [
    ['with nothing written', () => mount()],
    ['with an answer', () => mount(Object.values(WRITINGS).join('\n'), { attrs: ' minwords="400"' })],
    [
      'with an answer long enough, in the dark',
      () => mount(WRITINGS.breath, { attrs: ' minwords="5"', theme: 'dark' }),
    ],
    ['in high contrast', () => mount(WRITINGS.proof, { theme: 'hc' })],
    [
      'with a formula open',
      async () => {
        const at = await mount(WRITINGS.proof);
        await click(centre(textOf(at).querySelector('.formula') as Element));
        await settled(at);
        return at;
      },
    ],
    [
      'with no room left',
      async () => {
        const at = await mount('a '.repeat(MAX_WRITING_LENGTH / 2 - 1));
        await enter(at);
        await type(at, 'abcd');
        expect(at.root.querySelector('.notice')).not.toBeNull();
        return at;
      },
    ],
    [
      'in the whole window',
      async () => {
        const at = await mount(WRITINGS.experiment);
        await tool(at, 'Full window');
        return at;
      },
    ],
    [
      'handed in',
      async () => {
        const at = await mount(WRITINGS.experiment, { attrs: ' minwords="5"' });
        await at.player.submit();
        await settled(at);
        return at;
      },
    ],
  ];
  const windows = [
    [1280, 900],
    [390, 844],
    [320, 640],
  ] as const;

  it.each(
    windows.flatMap(([width, height]) => cases.map(([name, make]) => [name, width, height, make] as const)),
  )('%s, in a window of %d px', async (_, width, height, make) => {
    await page.viewport(width, height);
    const at = await make();
    await expectNoSeriousViolations(at.player);
    expectTargetSizes(at.root);
    // The dock is the formula field's own, with an index in a sign's button; a formula's scripts are as small as they are.
    for (const part of at.root.querySelectorAll('.board > :not(.dock, .page), .written > .foot'))
      expectReadableText(part);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    // Inside the frame's lines: it cuts off what reaches past them.
    const frame = at.root.querySelector('.board, .written') as HTMLElement;
    const start = frame.getBoundingClientRect().left + frame.clientLeft;
    for (const one of [...at.root.querySelectorAll('.tool')].filter((el) => el.checkVisibility())) {
      const { left, right } = one.getBoundingClientRect();
      expect([left >= start, right <= start + frame.clientWidth], nameOf(one)).toEqual([true, true]);
    }
  });

  it('with letters twice as large', async () => {
    await page.viewport(390, 844);
    document.documentElement.style.setProperty('font-size', '200%');
    const at = await mount(WRITINGS.breath, { attrs: ' minwords="40"' });
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    expectTargetSizes(at.root);
    await tool(at, 'Full window');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const { height } = textOf(at).parentElement?.getBoundingClientRect() ?? new DOMRect();
    expect(height).toBeGreaterThan(150);
  });
});
