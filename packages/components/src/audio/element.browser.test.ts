/**
 * `<astl-audio>` in a real player, for what the fixture matrix does not see: the transcript opened from the keyboard,
 * its lines as written, and the browser's own player beside it. The brief's Gherkin scenario is marked.
 */
import { PRACTICE_POLICY } from '@astrolabe/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { type Mounted, mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';

const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

afterEach(() => {
  document.body.replaceChildren();
});

const open = (name: string, locale = 'en', width = 768) =>
  mountPlayer(byName(name), { locale, theme: 'light', width, policy: PRACTICE_POLICY });
const audios = (mounted: Mounted) =>
  [...mounted.elements.values()].filter((el) => el.localName === 'astl-audio') as HTMLElement[];
const shadow = (el: HTMLElement) => el.shadowRoot as ShadowRoot;

/** Tabs from the start button until `target` has the focus (at most `max` presses). */
async function tabTo(mounted: Mounted, root: ShadowRoot, target: Element, max = 12): Promise<void> {
  mounted.start.focus();
  for (let i = 0; i < max && root.activeElement !== target; i++) await userEvent.keyboard('{Tab}');
  expect(root.activeElement).toBe(target);
}

describe('an audio', () => {
  // Gherkin "[student] read the transcript" (component level, keyboard).
  it('opens its transcript from the keyboard, with its lines as written, and keeps the native controls', async () => {
    const mounted = await open('audio-basic');
    const [bakery] = audios(mounted) as [HTMLElement];
    const root = shadow(bakery);
    const details = root.querySelector('details') as HTMLDetailsElement;
    const summary = root.querySelector('summary') as HTMLElement;
    const transcript = bakery.querySelector('astl-transcript') as HTMLElement;
    expect(details.open).toBe(false);
    expect(transcript.checkVisibility()).toBe(false);
    await tabTo(mounted, root, summary);
    expect(getComputedStyle(summary).outlineStyle).toBe('solid');
    await userEvent.keyboard('{Enter}');
    await settle(mounted);
    expect(details.open).toBe(true);
    // The rendered lines, as a reader sees them (innerText follows the layout's line breaks).
    expect(transcript.innerText.split('\n')).toEqual([
      'Anna: Good morning! Two rolls, please.',
      'Baker: Here you are. Anything else?',
      'Anna: No, thank you. Have a nice day!',
    ]);
    const audio = root.querySelector('audio') as HTMLAudioElement;
    expect([
      audio.controls,
      audio.preload,
      root.querySelectorAll('button, input, [tabindex]').length,
    ]).toEqual([true, 'metadata', 0]);
    await expectNoSeriousViolations(mounted.host);
    await userEvent.keyboard('{Enter}');
    expect(details.open).toBe(false);
  });

  it('labels the player by its title, and shows a blank line and a long address where they are', async () => {
    const mounted = await open('audio-long-transcript', 'en', 320);
    const [market] = audios(mounted) as [HTMLElement];
    const root = shadow(market);
    const audio = root.querySelector('audio') as HTMLAudioElement;
    expect(root.getElementById(audio.getAttribute('aria-labelledby') ?? '')?.textContent).toMatch(
      /^A long conversation at the market/,
    );
    (root.querySelector('summary') as HTMLElement).click();
    await settle(mounted);
    const transcript = market.querySelector('astl-transcript') as HTMLElement;
    const lines = transcript.innerText.split('\n');
    expect(lines[4]).toBe('');
    expect(lines.at(-1)).toMatch(/^https:\/\/assets\.astrolabe\.test\/a-very-long-address/);
    const box = root.querySelector('.text') as HTMLElement;
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
  });

  it('has no title or transcript when the source has none, and names the transcript in the UI language', async () => {
    const minimal = await open('audio-minimal');
    const root = shadow(audios(minimal)[0] as HTMLElement);
    expect([root.querySelector('[part~="title"]'), root.querySelector('details')]).toEqual([null, null]);
    expect(root.querySelector('audio')?.hasAttribute('aria-labelledby')).toBe(false);
    document.body.replaceChildren();
    const polish = await open('audio-polish', 'pl');
    const summary = shadow(audios(polish)[0] as HTMLElement).querySelector('summary') as HTMLElement;
    expect([summary.textContent, summary.lang]).toEqual(['Transkrypcja', 'pl']);
    expect(summary.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  });
});
