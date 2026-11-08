/**
 * The default ready styles as data: each is a style the format takes as it is written, and a document using all of
 * them is one the engine has nothing to say about, on the light theme an author writes on.
 */
import { cleanStyle, isStyleName } from '@astl/core/declarations';
import { createEngine } from '@astl/engine';
import { tokens } from '@astl/tokens';
import { describe, expect, it } from 'vitest';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { DEFAULT_STYLES } from './style-model.js';

describe('DEFAULT_STYLES', () => {
  it.each(DEFAULT_STYLES.map((preset) => [preset.name, preset] as const))(
    '%s: a style name, and a style the allow-list keeps whole, in its normal form',
    (name, preset) => {
      expect(isStyleName(name)).toBe(true);
      expect(cleanStyle(preset.style)).toMatchObject({ style: preset.style, removed: [] });
    },
  );

  it('six styles of boxes, then two of words, each name once; no style of words has a padding or a margin', () => {
    expect(DEFAULT_STYLES.map(({ name, text }) => [name, text === true])).toEqual([
      ['note', false],
      ['tip', false],
      ['important', false],
      ['definition', false],
      ['example', false],
      ['quote', false],
      ['highlight', true],
      ['small-print', true],
    ]);
    for (const preset of DEFAULT_STYLES.filter((one) => one.text === true)) {
      const properties = cleanStyle(preset.style).declarations.map(([property]) => property);
      expect(
        properties.filter((property) => /^(padding|margin)/.test(property)),
        preset.name,
      ).toEqual([]);
    }
  });

  it('all of them in one document: no issue on the light theme, contrast included', () => {
    const { surface, ink } = tokens.themes.light;
    const engine = createEngine({
      components: [gapDefinition],
      secret: 'ready-styles-test',
      groundColors: { surface, ink },
    });
    const rules = DEFAULT_STYLES.map(
      (preset) =>
        `<astl-style name="${preset.name}" label="${preset.name}" style="${preset.style}"></astl-style>`,
    ).join('');
    const boxes = DEFAULT_STYLES.filter((preset) => preset.text !== true)
      .map((preset) => `<p class="${preset.name}">A paragraph styled ${preset.name}.</p>`)
      .join('');
    const words = DEFAULT_STYLES.filter((preset) => preset.text === true)
      .map((preset) => `<span class="${preset.name}">${preset.name}</span>`)
      .join(' and ');
    const source = `<astl-doc lang="en">${rules}${boxes}<p>On the page: ${words}.</p><p class="note">In a box: ${words}, a <astl-gap id="g1" answer="cat"></astl-gap>.</p></astl-doc>`;
    expect(engine.validate(source).issues).toEqual([]);
  });
});
