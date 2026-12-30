/**
 * A Check element in the player: where practice checks one question at a time it checks its questions at once, as one
 * check, and they have no Check of their own; its row says how they came out, read out, the focus staying on its
 * button. A changed answer makes that stale. Help stays per field. In a test, and in practice that checks everything
 * at once, it does not show, and a page's own Check works as before.
 */
import { type AttemptPolicy, type Checker, PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { CONFORMANCE_SALT, conformanceEngine, resolveRef } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

const SOURCE = `<astl-doc lang="pl"><astl-page id="p1" label="Present Simple" check>
<p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis every Sunday.</p>
<p>My parents <astl-gap id="g2" answer="live"><astl-hint>Liczba mnoga.</astl-hint><astl-feedback when="incorrect">Spójrz na podmiot.</astl-feedback></astl-gap> in London.</p>
<p>The bus <astl-gap id="g3" answer="leaves"></astl-gap> at eight.</p>
<astl-check id="c1"></astl-check>
<astl-choice id="q1"><astl-prompt>Which is right?</astl-prompt><astl-option id="a" correct>He goes</astl-option><astl-option id="b">He go</astl-option></astl-choice>
</astl-page></astl-doc>`;

async function mount(
  policy: AttemptPolicy = PRACTICE_POLICY,
  source = SOURCE,
  wrap: (checker: Checker) => Checker = (checker) => checker,
): Promise<AstlPlayer> {
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  document.body.append(player);
  const checker = wrap(localChecker(engine, compiled.key, policy));
  await player.load({ view: compiled.view, policy, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const check = (player: AstlPlayer) => root(player).querySelector<HTMLElement>('astl-check');
const checkButton = (player: AstlPlayer) => check(player)?.querySelector<HTMLButtonElement>('button') ?? null;
/** Every Check of one question or field ("Sprawdź pole 1", "Sprawdź to pytanie"), not a page's or a Check element's. */
const ownChecks = (player: AstlPlayer) =>
  [...root(player).querySelectorAll('.astl-help:not([data-page]):not([data-check]) button')]
    .map(norm)
    .filter((name) => name?.startsWith('Sprawdź'));
const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));
const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};
const answer = async (player: AstlPlayer, answers: Record<string, string>) => {
  const entries = await Promise.all(
    Object.entries(answers).map(async ([id, value]) => [await resolveRef(id), value]),
  );
  player.setAnswers(Object.fromEntries(entries));
  await settle(player);
};
const verdicts = (player: AstlPlayer) =>
  (
    [...root(player).querySelectorAll('astl-gap')] as unknown as { feedback: { group?: string } | null }[]
  ).map((gap) => gap.feedback?.group ?? null);

describe('a Check element', () => {
  it('checks its three fields at once as one check; they have no Check of their own; it says "2 z 3 poprawnie"', async () => {
    const player = await mount({ ...PRACTICE_POLICY, maxChecks: 3 });
    // The fields have no Check of their own; the choice below keeps its own.
    expect(ownChecks(player)).toEqual(['Sprawdź to pytanie']);
    expect(check(player)?.checkVisibility()).toBe(true);
    const button = checkButton(player) as HTMLButtonElement;
    expect(norm(button)).toBe('Sprawdź 3 pytania');
    expect(button.querySelector('.astl-vh')?.textContent?.trim()).toBe('3 pytania');
    // Its row comes after the third sentence (and its field's row, hidden: nothing to show), where the check is.
    let before = check(player)?.previousElementSibling;
    while (before && before.localName !== 'p') before = before.previousElementSibling;
    expect(before?.textContent).toContain('The bus');
    await answer(player, { g1: 'plays', g2: 'lives', g3: 'leaves' });
    button.focus();
    button.click();
    await vi.waitFor(() =>
      expect(norm(check(player)?.querySelector('.help-summary'))).toBe('2 z 3 poprawnie'),
    );
    await settle(player);
    expect(verdicts(player)).toEqual(['correct', 'incorrect', 'correct']);
    expect(button.getAttribute('aria-describedby')).toBe(check(player)?.querySelector('.help-summary')?.id);
    await vi.waitFor(() => expect(live(player)).toContain('2 z 3 poprawnie'));
    // The focus stays on its button; one check was used.
    expect(root(player).activeElement).toBe(checkButton(player));
    expect(norm(root(player).querySelector('.footer .hint'))).toBe('Zostały 2 sprawdzenia');
    // The field with help keeps its row: its hint, and its feedback after the check, with no Check of its own.
    const g2 = [...root(player).querySelectorAll('.astl-help:not([data-check])')].find((row) =>
      row.previousElementSibling?.textContent?.includes('My parents'),
    );
    expect([...(g2?.querySelectorAll('button') ?? [])].map(norm)).toEqual(['Podpowiedź 1 z 1']);
    expect(norm(g2?.querySelector('.help-feedback .help-content'))).toBe('Spójrz na podmiot.');
    await expectNoSeriousViolations(player);
  });

  it('a changed answer makes its result stale; checking again says the new count', async () => {
    const player = await mount();
    await answer(player, { g1: 'plays', g2: 'lives', g3: 'leave' });
    checkButton(player)?.click();
    await vi.waitFor(() =>
      expect(norm(check(player)?.querySelector('.help-summary'))).toBe('1 z 3 poprawnie'),
    );
    await answer(player, { g2: 'live' });
    expect(check(player)?.querySelector('.help-summary')).toBeNull();
    expect(checkButton(player)?.hasAttribute('aria-describedby')).toBe(false);
    checkButton(player)?.click();
    await vi.waitFor(() =>
      expect(norm(check(player)?.querySelector('.help-summary'))).toBe('2 z 3 poprawnie'),
    );
  });

  it("player.check(its id) checks its questions as one check; the page's Check still checks the whole page", async () => {
    const player = await mount({ ...PRACTICE_POLICY, maxChecks: 5 });
    await answer(player, { g1: 'plays', g2: 'live', g3: 'leaves' });
    const response = await player.check(check(player)?.id as string);
    expect(response?.result.groups).toHaveLength(3);
    await settle(player);
    expect(norm(check(player)?.querySelector('.help-summary'))).toBe('3 z 3 poprawnie');
    expect(norm(root(player).querySelector('.footer .hint'))).toBe('Zostały 4 sprawdzenia');
    const pageRow = root(player).querySelector('.astl-help[data-page]');
    expect([...(pageRow?.querySelectorAll('button') ?? [])].map(norm)).toEqual(['Sprawdź tę stronę']);
    pageRow?.querySelector<HTMLButtonElement>('button')?.click();
    await vi.waitFor(() => expect(verdicts(player)).toEqual(['correct', 'correct', 'correct']));
  });

  it('takes the results of its questions only, from a server that does not know elements and grades everything', async () => {
    // A server before 0.3 ignores `elements`: what it sends back is a check of everything.
    const player = await mount(PRACTICE_POLICY, SOURCE, (checker) => ({
      ...checker,
      check: (request) => checker.check({ answers: request.answers }),
    }));
    await answer(player, { g1: 'plays', g2: 'lives', g3: 'leaves', q1: 'b' });
    checkButton(player)?.click();
    await vi.waitFor(() =>
      expect(norm(check(player)?.querySelector('.help-summary'))).toBe('2 z 3 poprawnie'),
    );
    await settle(player);
    expect(verdicts(player)).toEqual(['correct', 'incorrect', 'correct']);
    // The choice was not asked: no verdict, no result, its own Check still there.
    const choice = root(player).querySelector('astl-choice') as unknown as { feedback: unknown };
    expect(choice.feedback).toBeNull();
    expect(root(player).querySelector('.result')).toBeNull();
    expect(ownChecks(player)).toEqual(['Sprawdź to pytanie']);
  });

  it('three sentences with a field each and no Check element: one automatic Check after the third, as one check', async () => {
    const shape = `<astl-doc lang="en"><astl-page id="p1">
<p>First sentence with <astl-gap id="g1" answer="one"></astl-gap> in it.</p>
<p>Second sentence with <astl-gap id="g2" answer="two"></astl-gap> in it.</p>
<p>Third sentence with <astl-gap id="g3" answer="three"></astl-gap> in it.</p>
</astl-page></astl-doc>`;
    const player = await mount({ ...PRACTICE_POLICY, maxChecks: 3 }, shape);
    expect(ownChecks(player)).toEqual([]);
    const shared = [...root(player).querySelectorAll<HTMLElement>('.astl-help[data-check="auto"]')];
    expect(shared).toHaveLength(1);
    let before = shared[0]?.previousElementSibling;
    while (before && before.localName !== 'p') before = before.previousElementSibling;
    expect(before?.textContent).toContain('Third sentence');
    const button = shared[0]?.querySelector('button') as HTMLButtonElement;
    expect(norm(button)).toBe('Sprawdź 3 pytania');
    await answer(player, { g1: 'one', g2: 'too', g3: 'three' });
    button.focus();
    button.click();
    await vi.waitFor(() => expect(norm(shared[0]?.querySelector('.help-summary'))).toBe('2 z 3 poprawnie'));
    await settle(player);
    expect(verdicts(player)).toEqual(['correct', 'incorrect', 'correct']);
    expect(root(player).activeElement).toBe(button);
    expect(norm(root(player).querySelector('.footer .hint'))).toBe('Zostały 2 sprawdzenia');
    await expectNoSeriousViolations(player);
  });

  it('the fields of one step share an automatic Check in it; the only field of a step has its own', async () => {
    const field = (id: string) => `<astl-gap id="${id}" answer="a"></astl-gap>`;
    const player = await mount(
      PRACTICE_POLICY,
      `<astl-doc lang="en"><astl-page id="p1"><p>${field('g1')}</p><astl-steps>
<astl-materials><p>A pen, ${field('g2')} and ${field('g3')}</p></astl-materials>
<astl-step><astl-step-title>One</astl-step-title><p>${field('g4')}</p><p>${field('g5')} ${field('g6')}</p></astl-step>
<astl-step><p>${field('g7')}</p></astl-step></astl-steps></astl-page></astl-doc>`,
    );
    const shared = [...root(player).querySelectorAll<HTMLElement>('.astl-help[data-check="auto"]')];
    expect(shared.map((row) => norm(row.querySelector('button')))).toEqual([
      'Sprawdź 2 pytania',
      'Sprawdź 3 pytania',
    ]);
    expect(shared.map((row) => row.parentElement?.localName)).toEqual(['astl-materials', 'astl-step']);
    expect(ownChecks(player)).toEqual(['Sprawdź pole 1', 'Sprawdź pole 7']);
  });

  it('does not show in a test or where practice checks everything at once', async () => {
    for (const policy of [TEST_POLICY, { ...PRACTICE_POLICY, checkScope: 'exercise' } as AttemptPolicy]) {
      const player = await mount(policy);
      expect(check(player)?.checkVisibility(), policy.mode).toBe(false);
      expect(checkButton(player), policy.mode).toBeNull();
      expect(ownChecks(player), policy.mode).toEqual([]);
      document.body.replaceChildren();
    }
  });
});
