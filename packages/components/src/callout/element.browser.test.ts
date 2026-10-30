/**
 * `<astl-callout>` in a real player, for what the fixture matrix does not see: the note a screen reader finds and its
 * name, the icon and label of each kind, the content inside the box, and nothing on the keyboard path. The brief's
 * Gherkin scenario is marked.
 */
import { PRACTICE_POLICY } from '@astrolabe/core';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { type Mounted, mountPlayer } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';

const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

afterEach(() => {
  document.body.replaceChildren();
});

const open = (name: string, locale = 'en', theme: 'light' | 'dark' | 'hc' = 'light') =>
  mountPlayer(byName(name), { locale, theme, width: 768, policy: PRACTICE_POLICY });
const callouts = (mounted: Mounted) =>
  [...mounted.elements.values()].filter((el) => el.localName === 'astl-callout') as HTMLElement[];
const part = (el: HTMLElement, name: string) =>
  el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('a callout', () => {
  // Gherkin "[student] a tip" (component level: the accessibility tree as Playwright computes it).
  it('shows the tip icon and the word "Tip", and is a note named "Tip"', async () => {
    const mounted = await open('callout-tip');
    const [tip] = callouts(mounted) as [HTMLElement];
    const icon = part(tip, 'icon');
    expect(icon?.getClientRects().length).toBeGreaterThan(0);
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(text(part(tip, 'label'))).toBe('Tip');
    const note = page.getByRole('note', { name: 'Tip' });
    await expect.element(note).toBeInTheDocument();
    // Its content is the light DOM, shown in the note through its slot.
    const slot = part(tip, 'body')?.querySelector('slot');
    expect(slot?.assignedElements().map(text)).toEqual([
      'Read each sentence twice before you answer.',
      'Look for the verb first. Then ask who does it.',
    ]);
    await expectNoSeriousViolations(mounted.host);
  });

  it('names each kind in the UI language, information when no kind is written', async () => {
    const mixed = await open('callout-mixed', 'pl');
    expect(callouts(mixed).map((c) => [c.getAttribute('kind'), text(part(c, 'label'))])).toEqual([
      ['tip', 'Wskazówka'],
      [null, 'Informacja'],
      ['warning', 'Uwaga'],
    ]);
    // Each kind has its own icon: the label is not the only difference.
    const icons = callouts(mixed).map((c) => part(c, 'icon')?.innerHTML);
    expect(new Set(icons).size).toBe(3);
    for (const name of ['Wskazówka', 'Informacja', 'Uwaga'])
      await expect.element(page.getByRole('note', { name })).toBeInTheDocument();
  });

  it('holds its content inside the box, without a margin at its edges, and nothing to focus', async () => {
    const mounted = await open('callout-tip');
    const [tip] = callouts(mounted) as [HTMLElement];
    const box = part(tip, 'callout')?.getBoundingClientRect() as DOMRect;
    const blocks = [...tip.children] as HTMLElement[];
    expect(blocks.map((b) => b.localName)).toEqual(['p', 'ul']);
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      expect(rect.left >= box.left && rect.right <= box.right && rect.bottom <= box.bottom).toBe(true);
    }
    expect(getComputedStyle(blocks[1] as HTMLElement).marginBlockEnd).toBe('0px');
    expect(tip.shadowRoot?.querySelector('[tabindex], button, input, a')).toBeNull();
  });

  it('keeps every kind readable in the high contrast theme, with the box drawn', async () => {
    const mounted = await open('callout-mixed', 'en', 'hc');
    for (const callout of callouts(mounted)) {
      expect(getComputedStyle(part(callout, 'callout') as HTMLElement).borderInlineStartStyle).toBe('solid');
    }
    await expectNoSeriousViolations(mounted.host);
  });
});
