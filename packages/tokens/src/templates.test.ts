import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ACCENT_SOFT_TINT,
  accentSoftCss,
  builtInStyleTemplates,
  checkStyleTemplate,
  contrastRatio,
  isSafeStyleValue,
  type StyleTemplateShape,
  TEXT_PAIRS,
  templateColors,
  tokens,
  UI_PAIRS,
} from './index.js';
import { colorDistance, PICK_DISTANCE, PICK_FILL_DISTANCE } from './templates.js';

const base: StyleTemplateShape = {
  name: 'sample',
  version: 1,
  scopes: ['document', 'component'],
  messages: 'x.style.sample',
};
const kinds = (template: StyleTemplateShape, options?: Parameters<typeof checkStyleTemplate>[1]) =>
  checkStyleTemplate(template, options).map((p) => `${p.kind} ${p.at}`);

describe('contrastRatio', () => {
  it('follows the WCAG 2 formula for #rgb and #rrggbb', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#777', '#777777')).toBe(1);
  });

  it('refuses colours it cannot measure', () => {
    for (const color of ['red', 'rgb(0 0 0)', '#12345', '#ffffff80', 'var(--astl-ink)', '']) {
      expect(() => contrastRatio(color, '#ffffff'), color).toThrow(TypeError);
    }
  });
});

describe('isSafeStyleValue', () => {
  it('accepts values such as font stacks, lengths, var() and calc()', () => {
    for (const value of [
      '#7428c9',
      '16px',
      '0 3px 0 var(--astl-line)',
      'calc(1rem + 2px)',
      '"Segoe UI", Arial',
    ]) {
      expect(isSafeStyleValue(value), value).toBe(true);
    }
  });

  it('refuses anything that could end a declaration, a rule or a style element', () => {
    for (const value of [
      'red; color: blue',
      'red}',
      '{',
      '</style>',
      'a > b',
      '/* x',
      'red\\',
      '"open',
      "'",
      ' ',
    ]) {
      expect(isSafeStyleValue(value), value).toBe(false);
    }
  });

  it('refuses unbalanced brackets and line breaks, which would swallow the rules after them', () => {
    for (const value of ['calc(1px', 'url(a b', ')', '[a', 'a]', 'calc(1px))', '(a]', 'a\nb', 'a\rb']) {
      expect(isSafeStyleValue(value), JSON.stringify(value)).toBe(false);
    }
    for (const value of ['calc(var(--astl-space-2) * 2)', 'attr(data-x)', '"a(b"', "'[x'"]) {
      expect(isSafeStyleValue(value), value).toBe(true);
    }
  });
});

describe('templateColors', () => {
  it('applies tokens, then the theme values, of each template in order; other tokens are ignored', () => {
    expect(templateColors('dark', [])).toEqual(tokens.themes.dark);
    const a: StyleTemplateShape = {
      ...base,
      tokens: { accent: '#111111', 'radius-m': '1rem' },
      light: { accent: '#222222', ink: '#333333' },
    };
    const b: StyleTemplateShape = { ...base, tokens: { ink: '#444444' } };
    const light = templateColors('light', [a, b]);
    expect([light.accent, light.ink, light.canvas]).toEqual([
      '#222222',
      '#444444',
      tokens.themes.light.canvas,
    ]);
    expect(Object.keys(light)).toEqual(Object.keys(tokens.themes.light));
    expect(templateColors('dark', [a]).accent).toBe('#111111');
  });

  it("gives a template that sets its accent alone a tint of it as its soft accent, the player's color-mix()", () => {
    const forest: StyleTemplateShape = { ...base, light: { accent: '#1b7337' }, dark: { accent: '#76cf92' } };
    // 8% of the accent over #ffffff, 10% over #1a1d21, channel by channel.
    expect(templateColors('light', [forest])['accent-soft']).toBe('#edf4ef');
    expect(templateColors('dark', [forest])['accent-soft']).toBe('#232f2c');
    expect(ACCENT_SOFT_TINT).toEqual({ light: 8, dark: 10 });
    expect(accentSoftCss('dark')).toBe('color-mix(in srgb, var(--astl-accent) 10%, var(--astl-surface))');
    // An accent in `tokens` counts for both themes; the surface is the template's own when it sets one.
    const both: StyleTemplateShape = {
      ...base,
      tokens: { accent: '#1b7337' },
      light: { surface: '#000000' },
    };
    expect(templateColors('light', [both])['accent-soft']).toBe('#020904');
    // A soft accent set anywhere in the template stays; a template without an accent leaves the one before it.
    const own: StyleTemplateShape = {
      ...base,
      tokens: { 'accent-soft': '#eeeeee' },
      light: { accent: '#1b7337' },
    };
    expect(templateColors('light', [own])['accent-soft']).toBe('#eeeeee');
    const ink: StyleTemplateShape = { ...base, light: { ink: '#000000' } };
    expect(templateColors('light', [forest, ink])['accent-soft']).toBe('#edf4ef');
    expect(templateColors('light', [ink])['accent-soft']).toBe(tokens.themes.light['accent-soft']);
  });
});

describe('checkStyleTemplate', () => {
  it('accepts a plain template and one that only changes non-colour tokens', () => {
    expect(checkStyleTemplate(base)).toEqual([]);
    expect(
      checkStyleTemplate({ ...base, tokens: { 'radius-m': '14px', 'font-body': 'Georgia, serif' } }),
    ).toEqual([]);
  });

  it('reports the name, version, scopes, components and messages', () => {
    expect(
      kinds({
        ...base,
        name: 'Fancy Look',
        version: 0,
        scopes: ['document', 'document'],
        components: ['gap'],
        messages: '',
      }),
    ).toEqual([
      'name name',
      'version version',
      'scopes scopes',
      'components components.gap',
      'messages messages',
    ]);
    expect(kinds({ ...base, scopes: [] })).toEqual(['scopes scopes']);
    expect(kinds({ ...base, components: [] })).toEqual(['components components']);
    expect(
      kinds({
        ...base,
        catalogs: [
          { namespace: 'x.other', locale: 'en', messages: { label: 'Sample', description: 'One line.' } },
          { namespace: 'x.style.sample', locale: 'pl', messages: { label: '' } },
        ],
      }),
    ).toEqual(['messages catalogs.en', 'messages catalogs.pl.label', 'messages catalogs.pl.description']);
  });

  it('reports unknown tokens, unsafe values and colours it cannot check', () => {
    expect(
      kinds({
        ...base,
        tokens: { 'brand-pink': '#ff00aa', 'radius-m': '8px; color: red' },
        dark: { accent: 'oklch(70% 0.2 300)' },
      }),
    ).toEqual(['token tokens.brand-pink', 'value tokens.radius-m', 'color dark.accent']);
  });

  it('reports targets, focus rings, control borders and text sizes below their accessible minimum', () => {
    const small = {
      'target-min': '40px',
      'focus-width': '0.0625rem',
      'size-small': '0.8rem',
      'outline-width': 'thin',
    };
    expect(kinds({ ...base, tokens: small })).toEqual([
      'value tokens.target-min',
      'value tokens.focus-width',
      'value tokens.size-small',
      'value tokens.outline-width',
    ]);
    expect(
      checkStyleTemplate({ ...base, tokens: { 'target-min': '3rem', 'size-content': '1.25rem' } }),
    ).toEqual([]);
  });

  it('allows shape, spacing and type on parts, never borders, colours or display', () => {
    const parts = {
      'astl-choice': {
        option: {
          'border-radius': '20px',
          'box-shadow': '0 2px 0 var(--astl-line)',
          'border-style': 'solid',
          color: 'red',
          display: 'none',
        },
      },
    };
    expect(kinds({ ...base, parts })).toEqual([
      'property parts.astl-choice.option.border-style',
      'property parts.astl-choice.option.color',
      'property parts.astl-choice.option.display',
    ]);
    expect(kinds({ ...base, parts: { gap: { 'bad part': { gap: '1px' } } } })).toEqual([
      'part parts.gap',
      'part parts.gap.bad part',
    ]);
  });

  it('checks tags and part names against manifests when given', () => {
    const manifests = [{ tag: 'astl-choice', cssParts: ['option', 'prompt'] }];
    const template: StyleTemplateShape = {
      ...base,
      components: ['astl-choice', 'x-unknown'],
      parts: { 'astl-choice': { card: { gap: '4px' } }, 'x-other': { root: { gap: '4px' } } },
    };
    expect(kinds(template)).toEqual([]);
    expect(kinds(template, { manifests })).toEqual([
      'components components.x-unknown',
      'part parts.astl-choice.card',
      'part parts.x-other',
    ]);
  });

  it('reports text pairs under 4.5:1 and UI pairs under 3:1 in light and dark', () => {
    const problems = checkStyleTemplate({
      ...base,
      light: { 'ink-muted': '#9a9a9a' },
      dark: { outline: '#3a3f47' },
    });
    expect(problems.filter((p) => p.kind === 'text-contrast').map((p) => p.at)).toContain(
      'light: ink-muted on surface',
    );
    expect(problems.filter((p) => p.kind === 'ui-contrast').map((p) => p.at)).toContain(
      'dark: outline on canvas',
    );
    expect(
      problems.every((p) => p.at.startsWith('light: ink-muted') || p.at.startsWith('dark: outline')),
    ).toBe(true);
  });

  it("asks nothing of a look's accent for a sticky note: its title is in ink, so an accent that reads on the page passes", () => {
    // Each reads on the surface of its theme (4.6:1, 5.3:1) and not on the note's paper (4.0:1, 3.9:1).
    const problems = checkStyleTemplate({
      ...base,
      light: { accent: '#757575', 'accent-soft': '#ffffff' },
      dark: { accent: '#9b7fe8' },
    });
    expect(problems.filter((p) => p.at.includes('note'))).toEqual([]);
  });

  it('keeps picks apart from the verdict colours: the teal picks playful had next to its green fail', () => {
    const playful = builtInStyleTemplates.find((t) => t.name === 'playful') as StyleTemplateShape;
    const before: StyleTemplateShape = {
      ...playful,
      light: { ...playful.light, selected: '#0b6b70', 'selected-soft': '#e2f5f5' },
      dark: { ...playful.dark, selected: '#72d7da', 'selected-soft': '#11333a' },
    };
    expect(kinds(before).filter((k) => k.startsWith('pick-distance'))).toEqual([
      'pick-distance light: selected and success',
      'pick-distance light: selected-soft and success-soft',
      'pick-distance dark: selected and success',
    ]);
    // The plain themes keep the same distances.
    for (const theme of ['light', 'dark'] as const) {
      const colors = tokens.themes[theme];
      for (const verdict of ['success', 'danger'] as const) {
        expect(colorDistance(colors.selected, colors[verdict]), `${theme} ${verdict}`).toBeGreaterThanOrEqual(
          PICK_DISTANCE,
        );
        expect(
          colorDistance(colors['selected-soft'], colors[`${verdict}-soft`]),
          `${theme} ${verdict}-soft`,
        ).toBeGreaterThanOrEqual(PICK_FILL_DISTANCE);
      }
    }
  });

  // Each run checks a template twice, every pair: a slow runner gets more than the default 5 s.
  it("fails no accent for its soft accent's tint that passed with the theme's own soft accent", () => {
    const hex = fc
      .tuple(fc.nat(255), fc.nat(255), fc.nat(255))
      .map((rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`);
    for (const theme of ['light', 'dark'] as const) {
      const soft = tokens.themes[theme]['accent-soft'];
      let passing = 0;
      fc.assert(
        fc.property(hex, (accent) => {
          if (checkStyleTemplate({ ...base, [theme]: { accent, 'accent-soft': soft } }).length > 0) return;
          passing += 1;
          expect(checkStyleTemplate({ ...base, [theme]: { accent } }), `${theme} ${accent}`).toEqual([]);
        }),
        { numRuns: 600 },
      );
      // Enough accents passed to mean something.
      expect(passing, theme).toBeGreaterThan(100);
    }
    // At the limit: a red that reads 4.53:1 on the light theme's soft accent reads 4.58:1 on its own tint.
    const soft = tokens.themes.light['accent-soft'];
    expect(checkStyleTemplate({ ...base, light: { accent: '#da0000', 'accent-soft': soft } })).toEqual([]);
    expect(checkStyleTemplate({ ...base, light: { accent: '#da0000' } })).toEqual([]);
    expect(
      contrastRatio(
        '#da0000',
        templateColors('light', [{ ...base, light: { accent: '#da0000' } }])['accent-soft'],
      ),
    ).toBeCloseTo(4.58, 2);
  }, 20_000);

  it('checks a component template against the backgrounds of the scope around it, which show through', () => {
    // Own surfaces dark, ink light: fine alone, but the component's text also sits on the light page around it.
    const inverted: StyleTemplateShape = {
      ...base,
      scopes: ['component'],
      light: Object.fromEntries(Object.entries(tokens.themes.dark)),
    };
    expect(checkStyleTemplate({ ...inverted, scopes: ['document'] })).toEqual([]);
    const around = checkStyleTemplate(inverted).map((p) => p.at);
    expect(around).toContain('light: ink on the enclosing surface');
    expect(around.every((at) => at.includes('enclosing'))).toBe(true);
  });
});

describe('built-in templates', () => {
  const names = builtInStyleTemplates.map((t) => t.name);

  it('are playful and notebook, with unique names that are not variant names', () => {
    expect(names).toEqual(['playful', 'notebook']);
    expect(names).not.toContain('cards');
  });

  for (const template of builtInStyleTemplates) {
    it(`${template.name} passes the check and sets the whole colour scheme in light and dark`, () => {
      expect(checkStyleTemplate(template)).toEqual([]);
      for (const theme of ['light', 'dark'] as const) {
        expect(Object.keys(template[theme] ?? {}).sort(), theme).toEqual(
          Object.keys(tokens.themes[theme]).sort(),
        );
      }
    });
  }

  it('keep every pair when any document template is combined with any component template', () => {
    for (const outer of builtInStyleTemplates.filter((t) => t.scopes.includes('document'))) {
      for (const inner of builtInStyleTemplates.filter((t) => t.scopes.includes('component'))) {
        expect(checkStyleTemplate(inner, { within: [outer] }), `${inner.name} in ${outer.name}`).toEqual([]);
        // The same pairs, measured directly on the combined colours.
        for (const theme of ['light', 'dark'] as const) {
          const colors = templateColors(theme, [outer, inner]);
          for (const [fg, bg] of TEXT_PAIRS)
            expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
          for (const [fg, bg] of UI_PAIRS)
            expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('have an English and a Polish label and description in their own namespace', () => {
    for (const template of builtInStyleTemplates) {
      expect(template.messages).toBe(`astl.style.${template.name}`);
      const locales = (template.catalogs ?? []).map((c) => c.locale);
      expect(locales, template.name).toEqual(['en', 'pl']);
      for (const catalog of template.catalogs ?? []) {
        expect(catalog.namespace).toBe(template.messages);
        expect(Object.keys(catalog.messages).sort()).toEqual(['description', 'label']);
        for (const text of Object.values(catalog.messages)) {
          expect(text.trim()).not.toBe('');
          expect(text).not.toContain(String.fromCodePoint(0x2014));
        }
      }
    }
  });
});
