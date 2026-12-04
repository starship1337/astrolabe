/**
 * The host's Node side of Astrolabe, with no DOM: the editor and the player defined and constructed as the pages define
 * them, every built-in template, and the seed's output.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AstlEditor, builtInEditors, PAGE_ACTIONS, TOOLBAR_ITEMS } from '@astl/astrolabe/editor';
import { createEngine } from '@astl/astrolabe/server';
import { defineInNode, EXERCISES_FILE, type StoredExercise, seed } from '../server/seed.ts';
import { checkTemplates } from '../server/templates.ts';
import { pageActions, toolbarLayout } from '../src/editor-options.ts';
import { EXERCISES } from '../src/exercises.ts';

test('defines the editor and the player in Node, constructs them and reads the authoring kit', () => {
  assert.equal(typeof document, 'undefined');
  // The 0.4.0 editor threw "ResizeObserver is not defined" here, in its constructor.
  const editor = defineInNode('pl');
  assert.equal(customElements.get('astl-editor'), AstlEditor);
  assert.ok(editor instanceof AstlEditor);
  const { authoring } = editor;
  assert.equal(authoring.locale, 'pl');
  for (const { id, source } of EXERCISES) {
    const errors = authoring.validate(source).issues.filter((issue) => issue.severity === 'error');
    assert.deepEqual(errors, [], id);
  }
  // A draft with a mistake reads as the editor says it, in the author's language.
  const draft = `<astl-doc lang="pl"><astl-choice id="q"><astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a">Kret</astl-option><astl-option id="b">Lis</astl-option></astl-choice></astl-doc>`;
  const [issue] = authoring.validate(draft).issues;
  assert.ok(issue);
  assert.equal(issue.code, 'CHOICE_CORRECT_MISSING');
  assert.match(authoring.describe(issue, draft), /nie ma poprawnej odpowiedzi/);

  const Player = customElements.get('astl-player');
  assert.ok(Player !== undefined, '<astl-player> is defined');
  assert.equal(new Player().localName, 'astl-player');
});

test("this host's toolbar and page heads name only what the editor has", () => {
  assert.deepEqual(
    toolbarLayout.flat().filter((item) => !TOOLBAR_ITEMS.includes(item)),
    [],
  );
  assert.deepEqual(toolbarLayout[0], ['undo', 'redo']);
  assert.deepEqual(
    pageActions.filter((action) => !PAGE_ACTIONS.includes(action)),
    [],
  );
});

test('every built-in template validates in English and Polish, and every starter compiles', async () => {
  const { checked, starters, problems } = await checkTemplates(
    createEngine({ secret: 'host-example-tests-only' }),
  );
  assert.deepEqual(problems, []);
  const named = builtInEditors.flatMap((descriptor) => descriptor.templates ?? []).length;
  assert.ok(named > 0);
  assert.equal(starters, 2 * named);
  assert.equal(checked, 2 * (builtInEditors.length + named));
});

test('the seed writes every exercise for the server: the view to show, the key to keep', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'host-seed-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  await seed({ dataDir, secret: 'host-example-tests-only' });
  const stored: StoredExercise[] = JSON.parse(readFileSync(join(dataDir, EXERCISES_FILE), 'utf8'));
  assert.deepEqual(
    stored.map(({ id, title, lang }) => ({ id, title, lang })),
    EXERCISES.map(({ id, title, source }) => ({ id, title, lang: /lang="([a-z]+)"/.exec(source)?.[1] })),
  );
  for (const exercise of stored) {
    assert.match(exercise.view, /^<astl-doc /, exercise.id);
    assert.doesNotMatch(
      exercise.view,
      /\scorrect[\s>=]|\sanswer=|<astl-hint|<astl-explanation|<astl-feedback/,
    );
    assert.equal(exercise.key.viewHash, exercise.viewHash);
  }
});
