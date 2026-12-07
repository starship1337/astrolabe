/**
 * Style templates in `<astl-player>`, by computed style: each scope, precedence (component > document > player
 * default), light, dark and auto, never in hc or under forced colours, unknown names ignored, unsafe input dropped,
 * one shared stylesheet that follows later registrations.
 */
import { PRACTICE_POLICY, type StyleTemplate } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { templateColors, tokens } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { styleTemplatesCss } from './templates.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;

/** One gap and two choices; attributes for the document, the first choice and the gap. */
function view(doc = '', first = '', gap = ''): string {
  return (
    `<astl-doc format="1" lang="en" dir="ltr"${doc}><astl-page id="${id('page')}">` +
    `<p>A fox is a <astl-gap id="${id('gap')}" v="1" size="8"${gap}></astl-gap>.</p>` +
    `<astl-choice id="${id('one')}" v="1"${first}><astl-option id="${id('oa')}">A</astl-option>` +
    `<astl-option id="${id('ob')}">B</astl-option></astl-choice>` +
    `<astl-choice id="${id('two')}" v="1"><astl-option id="${id('oc')}">C</astl-option>` +
    `<astl-option id="${id('od')}">D</astl-option></astl-choice>` +
    '</astl-page></astl-doc>'
  );
}

const template = (name: string, extra: Partial<StyleTemplate>): StyleTemplate => ({
  name,
  version: 1,
  scopes: ['document', 'component'],
  messages: `x.style.${name}`,
  ...extra,
});
const sea = template('sea', {
  tokens: { 'radius-m': '21px' },
  light: { accent: '#0b5d73' },
  dark: { accent: '#7fd3ea' },
  parts: { 'astl-choice': { option: { 'letter-spacing': '1px' } } },
});
const forest = template('forest', {
  light: { accent: '#1d6b3a' },
  dark: { accent: '#76cf92' },
  parts: { 'astl-choice': { option: { 'letter-spacing': '2px' } } },
});
const pageOnly = template('page-only', { scopes: ['document'], light: { accent: '#7a2fb3' } });
const gapOnly = template('gap-only', {
  scopes: ['component'],
  components: ['astl-gap'],
  light: { accent: '#8a4b00' },
});
const unsafe = template('unsafe', {
  tokens: { 'radius-s': '7px', 'radius-m': '1px; color: red', 'radius-l': 'calc(1px' },
  parts: { 'astl-choice': { option: { 'border-style': 'dashed', 'padding-inline-start': '9px' } } },
});
// A soft accent of its own, which no tint replaces.
const tide = template('tide', { light: { accent: '#0b5d73', 'accent-soft': '#e0f0f4' } });
// Registered after `unsafe`: it still applies, so no value of `unsafe` swallowed the rules after it.
const dawn = template('dawn', {
  scopes: ['document'],
  tokens: { 'duration-fast': '400ms' },
  light: { accent: '#3d5a00' },
});

const BASE_ACCENT = tokens.themes.light.accent;
const players: AstlPlayer[] = [];

beforeAll(() => {
  definePlayer({
    elements: [gapElement, choiceElement],
    styleTemplates: [sea, forest, pageOnly, gapOnly, unsafe, dawn, tide],
  });
});

afterEach(async () => {
  for (const player of players.splice(0)) player.remove();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

async function mount(source: string, attributes: Readonly<Record<string, string>> = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  for (const [name, value] of Object.entries(attributes)) player.setAttribute(name, value);
  document.body.append(player);
  players.push(player);
  // One Check for everything, at the foot: a look styles it (the chrome's primary button).
  await player.load({ view: source, policy: { ...PRACTICE_POLICY, checkScope: 'exercise' } });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const root = (player: AstlPlayer) => shadow(player).querySelector('.root') as HTMLElement;
const part = (player: AstlPlayer, name: string) =>
  shadow(player).querySelector(`#${id(name)}`) as HTMLElement;
const option = (player: AstlPlayer, name: string) =>
  part(player, name).shadowRoot?.querySelector('[part~="option"]') as HTMLElement;
const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(`--astl-${name}`).trim();

/** Accent of the player root, the gap and both choices, and the letter spacing of each choice's options. */
function looks(player: AstlPlayer) {
  return {
    root: token(root(player), 'accent'),
    gap: token(part(player, 'gap'), 'accent'),
    one: token(part(player, 'one'), 'accent'),
    two: token(part(player, 'two'), 'accent'),
    spacing: [
      getComputedStyle(option(player, 'one')).letterSpacing,
      getComputedStyle(option(player, 'two')).letterSpacing,
    ],
  };
}

async function emulate(
  name: 'prefers-color-scheme' | 'forced-colors' | 'prefers-reduced-motion',
  value: string,
): Promise<void> {
  await cdp().send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
  expect(matchMedia(`(${name}: ${value})`).matches, `${name}: ${value} emulated`).toBe(true);
}

describe('style templates in the player', () => {
  it('adopt one generated stylesheet, shared by every player', async () => {
    const a = await mount(view());
    const b = await mount(view());
    // The last sheet but the help module's (the rows of practice that checks one question at a time).
    const sheetOf = (p: AstlPlayer) => shadow(p).adoptedStyleSheets.at(-1);
    expect(sheetOf(a)).toBe(sheetOf(b));
    const text = [...(sheetOf(a)?.cssRules ?? [])].map((r) => r.cssText).join('\n');
    expect(text).toContain('astl-component');
    expect(text).toContain('[style-template="sea"]');
  });

  it('change nothing without a template, and ignore unknown names', async () => {
    const plain = {
      root: BASE_ACCENT,
      gap: BASE_ACCENT,
      one: BASE_ACCENT,
      two: BASE_ACCENT,
      spacing: ['normal', 'normal'],
    };
    expect(looks(await mount(view()))).toEqual(plain);
    expect(looks(await mount(view(' style-template="nope"', ' style-template="nope"')))).toEqual(plain);
  });

  it('document scope: the whole player, canvas and chrome', async () => {
    const player = await mount(view(' style-template="sea"'));
    expect(root(player).dataset.styleTemplate).toBe('sea');
    expect(looks(player)).toEqual({
      root: '#0b5d73',
      gap: '#0b5d73',
      one: '#0b5d73',
      two: '#0b5d73',
      spacing: ['1px', '1px'],
    });
    const check = shadow(player).querySelector('.footer .button.primary') as HTMLElement;
    expect(getComputedStyle(check).backgroundColor).toBe('rgb(11, 93, 115)');
    expect(getComputedStyle(check).borderStartStartRadius).toBe('21px');
  });

  it('component scope: the element and its subtree, over the document template', async () => {
    const player = await mount(view(' style-template="sea"', ' style-template="forest"'));
    expect(looks(player)).toEqual({
      root: '#0b5d73',
      gap: '#0b5d73',
      one: '#1d6b3a',
      two: '#0b5d73',
      spacing: ['2px', '1px'],
    });
    // The subtree: the option row inside the choice's shadow root uses the component's accent.
    expect(token(option(player, 'one'), 'accent')).toBe('#1d6b3a');
  });

  it("the player's default applies when the view names no template it knows, and the document's wins", async () => {
    expect(looks(await mount(view(), { 'style-template': 'forest' })).root).toBe('#1d6b3a');
    expect(looks(await mount(view(' style-template="nope"'), { 'style-template': 'forest' })).root).toBe(
      '#1d6b3a',
    );
    // No mix: the document's template replaces the default, parts included.
    expect(looks(await mount(view(' style-template="sea"'), { 'style-template': 'forest' }))).toEqual({
      root: '#0b5d73',
      gap: '#0b5d73',
      one: '#0b5d73',
      two: '#0b5d73',
      spacing: ['1px', '1px'],
    });
    const property = await mount(view());
    property.styleTemplate = 'sea';
    await property.updateComplete;
    expect(property.getAttribute('style-template')).toBe('sea');
    expect(looks(property).root).toBe('#0b5d73');
  });

  it('apply only at their scopes and to the tags they allow', async () => {
    const restricted = await mount(view('', ' style-template="gap-only"', ' style-template="gap-only"'));
    expect([looks(restricted).gap, looks(restricted).one]).toEqual(['#8a4b00', BASE_ACCENT]);
    expect(looks(await mount(view(' style-template="gap-only"'))).root).toBe(BASE_ACCENT);
    expect(looks(await mount(view(), { 'style-template': 'gap-only' })).root).toBe(BASE_ACCENT);
    expect(looks(await mount(view('', ' style-template="page-only"'))).one).toBe(BASE_ACCENT);
    expect(looks(await mount(view(' style-template="page-only"'))).root).toBe('#7a2fb3');
  });

  it('use their dark values in the dark theme, and follow prefers-color-scheme in auto', async () => {
    const player = await mount(view(' style-template="sea"', ' style-template="forest"'), { theme: 'dark' });
    expect([looks(player).root, looks(player).one]).toEqual(['#7fd3ea', '#76cf92']);
    expect(token(root(player), 'radius-m')).toBe('21px');
    player.theme = 'auto';
    await player.updateComplete;
    await emulate('prefers-color-scheme', 'dark');
    expect([looks(player).root, looks(player).one]).toEqual(['#7fd3ea', '#76cf92']);
    await emulate('prefers-color-scheme', 'light');
    expect([looks(player).root, looks(player).one]).toEqual(['#0b5d73', '#1d6b3a']);
    player.theme = 'light';
    await player.updateComplete;
    expect(looks(player).root).toBe('#0b5d73');
  });

  it('keep values set for light alone away from a dark system in auto', async () => {
    const player = await mount(view(' style-template="dawn"'), { theme: 'auto' });
    await emulate('prefers-color-scheme', 'dark');
    expect(looks(player).root).toBe(tokens.themes.dark.accent);
    await emulate('prefers-color-scheme', 'light');
    expect(looks(player).root).toBe('#3d5a00');
  });

  it('keep durations at zero under reduced motion, whatever a template sets', async () => {
    const player = await mount(view(' style-template="dawn"'));
    expect(token(root(player), 'duration-fast')).toBe('400ms');
    await emulate('prefers-reduced-motion', 'reduce');
    expect(token(root(player), 'duration-fast')).toBe('0ms');
  });

  it('give a template that sets its accent alone a tint of it as its soft accent, the one templateColors measures', async () => {
    /** The soft accent where `el` is, as 0-255 channels (a mix in sRGB computes to `color(srgb r g b)`). */
    const soft = (el: Element): number[] => {
      const probe = document.createElement('span');
      probe.style.setProperty('background-color', 'var(--astl-accent-soft)');
      el.append(probe);
      const css = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const srgb = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)/.exec(css);
      if (srgb !== null) return srgb.slice(1, 4).map((v) => Math.round(Number(v) * 255));
      const rgb = /^rgba?\((\d+), (\d+), (\d+)/.exec(css);
      if (rgb === null) throw new Error(css);
      return rgb.slice(1, 4).map(Number);
    };
    const hex = (color: string) => [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
    const near = (got: number[], want: string) => {
      for (const [i, c] of got.entries())
        expect(Math.abs(c - (hex(want)[i] ?? -9)), `${got} for ${want}`).toBeLessThanOrEqual(1);
    };

    const player = await mount(view(' style-template="sea"', ' style-template="forest"'));
    near(soft(root(player)), templateColors('light', [sea])['accent-soft']);
    // The component's own accent, over the surface it sits on (inside its shadow root: a light-DOM child of the
    // element is not drawn).
    near(soft(option(player, 'one')), templateColors('light', [sea, forest])['accent-soft']);
    player.theme = 'dark';
    await player.updateComplete;
    near(soft(root(player)), templateColors('dark', [sea])['accent-soft']);
    expect(templateColors('dark', [sea])['accent-soft']).not.toBe(tokens.themes.dark['accent-soft']);
    // A soft accent of its own stays; no template, the theme's.
    near(soft(root(await mount(view(' style-template="tide"')))), '#e0f0f4');
    near(soft(root(await mount(view()))), tokens.themes.light['accent-soft']);
  });

  it('never apply in the high contrast theme or under forced colours', async () => {
    const player = await mount(view(' style-template="sea"', ' style-template="forest"'), { theme: 'hc' });
    const off = { root: tokens.themes.hc.accent, gap: tokens.themes.hc.accent, one: tokens.themes.hc.accent };
    expect(looks(player)).toMatchObject({ ...off, spacing: ['normal', 'normal'] });
    expect(token(root(player), 'radius-m')).toBe(tokens.scale['radius-m']);

    const forced = await mount(view(' style-template="sea"', ' style-template="forest"'), { theme: 'light' });
    await emulate('forced-colors', 'active');
    expect(looks(forced)).toMatchObject({
      root: 'Highlight',
      one: 'Highlight',
      spacing: ['normal', 'normal'],
    });
    expect(token(root(forced), 'radius-m')).toBe(tokens.scale['radius-m']);
  });

  it('drop unsafe values and part properties that would override verdicts', async () => {
    const player = await mount(view(' style-template="unsafe"'));
    expect(token(root(player), 'radius-s')).toBe('7px');
    expect(token(root(player), 'radius-m')).toBe(tokens.scale['radius-m']);
    expect(token(root(player), 'radius-l')).toBe(tokens.scale['radius-l']);
    const row = getComputedStyle(option(player, 'one'));
    expect([row.paddingInlineStart, row.borderBlockStartStyle]).toEqual(['9px', 'solid']);
  });

  it('restyle mounted players when a template is registered later', async () => {
    const player = await mount(view(' style-template="late"'));
    expect(looks(player).root).toBe(BASE_ACCENT);
    definePlayer({ elements: [], styleTemplates: [template('late', { light: { accent: '#5a3b00' } })] });
    expect(looks(player).root).toBe('#5a3b00');
  });

  it('refuse a template without scopes before registering anything, so players keep rendering', async () => {
    const untyped = { name: 'loose', version: 1, messages: 'x.style.loose' } as unknown as StyleTemplate;
    expect(() => definePlayer({ elements: [], styleTemplates: [untyped] })).toThrow(
      /needs a version, scopes/,
    );
    expect(looks(await mount(view(' style-template="sea"'))).root).toBe('#0b5d73');
  });

  it('refuse a name taken by another template and names that are not kebab-case', () => {
    expect(() => definePlayer({ elements: [], styleTemplates: [sea] })).not.toThrow();
    expect(() => definePlayer({ elements: [], styleTemplates: [{ ...sea }] })).toThrow(/already registered/);
    expect(() => definePlayer({ elements: [], styleTemplates: [template('Sea Side', {})] })).toThrow(
      /kebab-case/,
    );
  });

  it('write logical, balanced CSS that names only valid templates and tags', () => {
    const css = styleTemplatesCss(
      [sea, gapOnly, template('Bad Name', { tokens: { accent: '#000000' } })],
      ['astl-gap'],
    );
    expect(css.split('{').length).toBe(css.split('}').length);
    expect(css).not.toContain('Bad Name');
    expect(css).not.toMatch(/\b(left|right|top|bottom)\b/);
    expect(css).toContain('.canvas astl-gap[style-template="gap-only"]');
  });
});
