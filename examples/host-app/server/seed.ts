/**
 * `node --run seed`: what this host prepares before it serves, in plain Node with no DOM. It defines the editor and the
 * player as its pages do and reads the editor's authoring kit (a server validates drafts with it), checks every
 * built-in template, then compiles the exercises and writes them where the server reads them: data/exercises.json,
 * views and answer keys, which never leaves the server.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AstlEditor, defineEditor } from '@astl/astrolabe/editor';
import { definePlayer } from '@astl/astrolabe/player';
import { type AnswerKey, createEngine } from '@astl/astrolabe/server';
import { editorOptions } from '../src/editor-options.ts';
import { EXERCISES } from '../src/exercises.ts';
import { checkTemplates, type TemplateCheck } from './templates.ts';

/** One compiled exercise as the server keeps it. */
export interface StoredExercise {
  readonly id: string;
  readonly title: string;
  readonly lang: string;
  readonly viewHash: string;
  readonly view: string;
  readonly key: AnswerKey;
}

export const DATA_DIR: string = fileURLToPath(new URL('../data/', import.meta.url));
export const EXERCISES_FILE = 'exercises.json';

export interface SeedResult {
  readonly exercises: readonly StoredExercise[];
  readonly templates: TemplateCheck;
}

/** Defines `<astl-editor>` and `<astl-player>` here, where there is no browser, and reads the editor's authoring kit. */
export function defineInNode(locale = 'en'): AstlEditor {
  defineEditor(editorOptions);
  definePlayer();
  const editor = new AstlEditor();
  editor.locale = locale;
  return editor;
}

/** Checks the kit and the templates, compiles the exercises with `secret` and writes them into `dataDir`. */
export async function seed(options: {
  readonly dataDir: string;
  readonly secret: string | Uint8Array;
}): Promise<SeedResult> {
  const engine = createEngine({ secret: options.secret });
  const { authoring } = defineInNode();

  const templates = await checkTemplates(engine);
  if (templates.problems.length > 0) throw new Error(`Templates:\n  ${templates.problems.join('\n  ')}`);

  const exercises: StoredExercise[] = [];
  for (const { id, title, source } of EXERCISES) {
    // What the author page shows for it: warnings are advice, an error stops the seed.
    const errors = authoring.validate(source).issues.filter((issue) => issue.severity === 'error');
    if (errors.length > 0)
      throw new Error(`${id}: ${errors.map((issue) => authoring.describe(issue, source)).join(' ')}`);
    const compiled = await engine.compile(source, { salt: id });
    if (!compiled.ok) throw new Error(`${id}: does not compile`);
    const { view, viewHash, key, metadata } = compiled;
    exercises.push({ id, title, lang: metadata.lang, viewHash, view, key });
  }

  mkdirSync(options.dataDir, { recursive: true });
  writeFileSync(join(options.dataDir, EXERCISES_FILE), `${JSON.stringify(exercises, null, 2)}\n`);
  return { exercises, templates };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The views are compiled with it; the server grades with the keys alone. Never a fixed fallback in production.
  const secret = process.env.ASTL_SECRET || randomBytes(32);
  const dataDir = process.env.HOST_DATA_DIR || DATA_DIR;
  const { exercises, templates } = await seed({ dataDir, secret });
  console.log(
    `seed: ${templates.checked} templates valid in ${['en', 'pl'].join(' and ')} (${templates.starters} starters ` +
      `compiled); ${exercises.length} exercises compiled into ${join(dataDir, EXERCISES_FILE)}`,
  );
}
