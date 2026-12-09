/**
 * `@astl/astrolabe/editor` in Node (#33): a server or a test validates a draft and reads its outline with
 * `createAuthoring`, imported from the umbrella's editor entry without a DOM; it reports what the editor shows. A host's
 * upload or picture library takes `UploadRefused` from the same entry, and a page of starters `loadMenuMessages`.
 */
import { expect, it } from 'vitest';
import { createEngine } from './engine.js';

const DRAFT = `<astl-doc lang="pl"><astl-page id="p1" label="Zwierzęta">
  <p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a">Pstrąg</astl-option>
    <astl-option id="b">Kret</astl-option>
  </astl-choice>
</astl-page></astl-doc>`;

it('imports createAuthoring with no DOM, and validates and outlines a draft as the editor does', async () => {
  expect(typeof document).toBe('undefined');
  const { builtInDefinitions, builtInEditors, createAuthoring } = await import('./editor.js');
  const authoring = createAuthoring({
    engine: createEngine({ components: builtInDefinitions }),
    descriptors: builtInEditors,
    locale: 'pl',
  });
  const issues = authoring.validate(DRAFT).issues;
  expect(issues.map((issue) => issue.code)).toEqual(['CHOICE_CORRECT_MISSING']);
  // Named as the author sees it, never by id (#31).
  expect(authoring.describe(issues[0] as (typeof issues)[number], DRAFT)).toBe(
    'Pytanie 2 na stronie 1 nie ma poprawnej odpowiedzi.',
  );
  const [page] = authoring.outline(DRAFT).pages;
  expect(page?.blocks.map((block) => [block.label, block.points, block.errors])).toEqual([
    ['Luka', 1, 0],
    ['Pytanie zamknięte', 1, 1],
  ]);
});

it("loads the starters' and types' one-line descriptions for a host that lists them beside the editor", async () => {
  const { builtInDefinitions, builtInEditors, createAuthoring, loadMenuMessages } = await import(
    './editor.js'
  );
  const kit = async (withMenu: boolean) =>
    createAuthoring({
      engine: createEngine({ components: builtInDefinitions }),
      descriptors: builtInEditors,
      locale: 'pl',
      catalogs: withMenu ? await loadMenuMessages() : [],
    });
  const choice = builtInEditors.find((editor) => editor.manifest.tag === 'astl-choice');
  const opinion = choice?.templates?.find((template) => template.id === 'opinion-question');
  const describe = (authoring: Awaited<ReturnType<typeof kit>>) =>
    authoring.t(choice?.manifest.messages ?? '', opinion?.description ?? '');
  // Without them a description is its key; with them, the line in the kit's locale.
  expect(describe(await kit(false))).toBe('template.opinion.description');
  expect(describe(await kit(true))).toBe('Pytanie bez złych odpowiedzi: wybór zostaje, bez oceny');
  const all = await kit(true);
  for (const editor of builtInEditors) {
    expect(all.t(editor.manifest.messages, editor.description), editor.manifest.tag).not.toBe(
      editor.description,
    );
    for (const template of editor.templates ?? []) {
      const key = template.description ?? editor.description;
      expect(all.t(editor.manifest.messages, key), `${editor.manifest.tag}:${template.id}`).not.toBe(key);
    }
  }
});

it('gives UploadRefused with no DOM, for a host upload or picture library to tell the author why', async () => {
  const { UploadRefused } = await import('./editor.js');
  const refused = new UploadRefused('Plik jest za duży.');
  expect(refused).toBeInstanceOf(Error);
  expect(refused).toMatchObject({ name: 'UploadRefused', message: 'Plik jest za duży.' });
});

it('constructs <astl-editor> outside a browser and reads its authoring', async () => {
  // Lit's own shim gives the element a base class in Node; nothing the browser alone has may run before it connects.
  const { AstlEditor, defineEditor } = await import('./editor.js');
  defineEditor();
  const editor = new AstlEditor();
  editor.locale = 'pl';
  const { authoring } = editor;
  expect(authoring.locale).toBe('pl');
  expect(authoring.validate(DRAFT).issues.map((issue) => issue.code)).toEqual(['CHOICE_CORRECT_MISSING']);
});
