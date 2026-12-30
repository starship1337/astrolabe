/**
 * The built-ins' named starters (`EditorDescriptor.templates`) in the authoring kit, in Polish and English: the grouped
 * insert menu lists each under "Exercises"; pressed into an empty document it inserts a whole exercise (a level-3
 * heading that names its topic, an instruction, the content) that validates without issues, its components get fresh
 * ids and the inspector, and the preview plays it.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { authoringFor, engine, mountKit, root, settle, waitFor } from '../../editor/src/testing/kit.js';
import { builtInEditors } from './editors.js';

const starters = builtInEditors.flatMap((descriptor) =>
  (descriptor.templates ?? []).map((template) => ({ descriptor, template, tag: descriptor.manifest.tag })),
);
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** A picture the test server serves (the URL policy needs an absolute http address). */
const PICTURE = new URL('/packages/components/src/gap/fixtures/gap-picture/tree.svg', location.href).href;
/** The starters of types with a picture that show none: they draw a shape of their own, and ask for nothing. */
const DRAWN = ['fractions-in-two-colours'];

afterEach(() => {
  document.body.replaceChildren();
});

it('has the starters of the catalogue for the six first built-ins', () => {
  expect(starters.map(({ tag, template }) => `${tag} ${template.id}`)).toEqual(
    expect.arrayContaining([
      'astl-gap fill-the-gaps',
      'astl-choice multiple-choice',
      'astl-select choose-from-a-list',
      'astl-select click-the-right-word',
      'astl-true-false true-or-false',
      'astl-order ordering',
      'astl-categorise sort-into-groups',
    ]),
  );
});

describe.each(['pl', 'en'])('starters in %s', (locale) => {
  const authoring = authoringFor(locale);

  it.each(starters)(
    '$tag $template.id: listed, inserted, valid, inspected and previewed',
    async (starter) => {
      const { descriptor, template, tag } = starter;
      const source = `<astl-doc lang="${locale}">\n</astl-doc>`;
      const kit = await mountKit(source, { authoring, width: 768 });
      kit.textarea.setSelectionRange(source.indexOf('\n') + 1, source.indexOf('\n') + 1);
      const t = (key: string) => authoring.t(descriptor.manifest.messages, key);
      const button = root(kit.menu).querySelector<HTMLButtonElement>(
        `[aria-labelledby="group-exercises"] button[data-tag="${tag}"][data-template="${template.id}"]`,
      );
      // What the button shows: its label and description (the colon between them is for screen readers).
      const shown = (el: Element | null | undefined) => {
        const copy = el?.cloneNode(true) as Element | undefined;
        for (const hidden of copy?.querySelectorAll('.astl-vh') ?? []) hidden.remove();
        return text(copy);
      };
      expect(shown(button?.querySelector('.label'))).toBe(t(template.label));
      expect(shown(button?.querySelector('.description'))).toBe(t(template.description ?? ''));
      button?.click();
      await settle(kit);
      // A type whose zones or pins sit on a picture asks for the picture first: give it one and its alt text.
      const pictured = descriptor.fields?.some(
        (f) => f.kind === 'picture-regions' || f.kind === 'picture-points',
      );
      if (pictured && !DRAWN.includes(template.id)) {
        const dialog = await waitFor(() =>
          root(kit.menu).querySelector('astl-picture-dialog')?.shadowRoot?.querySelector('dialog[open]'),
        );
        const [address, alt] = [
          ...dialog.querySelectorAll<HTMLInputElement>('input[type="url"], input[type="text"]'),
        ];
        for (const [input, value] of [
          [address, PICTURE],
          [alt, 'A picture'],
        ] as const) {
          if (input === undefined) throw new Error('no picture field');
          input.value = value;
          input.dispatchEvent(new Event('input'));
        }
        dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
        await settle(kit);
      }

      const written = kit.adapter.getSource();
      // A starter of pages (Watch, then answer) opens its first page with them.
      expect(written).toMatch(/<astl-doc lang="[a-z]+">\n(?:<astl-page [^>]*>)?<h3>[^<]+<\/h3><p>[^<]+<\/p>/);
      expect(written).not.toContain('{{');
      // The heading names the topic of the sample (as "Animal homes"), never the starter or its type.
      const heading = text(new DOMParser().parseFromString(written, 'text/html').querySelector('h3'));
      for (const name of [t(template.label), t(descriptor.label)]) {
        expect(heading.toLocaleLowerCase(locale)).not.toContain(name.toLocaleLowerCase(locale));
      }
      expect(engine.validate(written).issues).toEqual([]);
      const ids = [...written.matchAll(new RegExp(`<${tag} id="([^"]+)"`, 'g'))].map((m) => m[1] ?? '');
      expect(ids).toEqual(ids.map((_, i) => `${descriptor.idPrefix}-${i + 1}`));

      kit.adapter.select(ids[0] ?? '');
      await settle(kit);
      expect(text(root(kit.inspector).querySelector('h2'))).toContain(t(descriptor.label));

      await kit.preview.refresh();
      expect(kit.preview.state).toBe('ready');
      const player = root(kit.preview.player as AstlPlayer);
      expect(player.querySelectorAll(tag)).toHaveLength(ids.length);
    },
  );
});
