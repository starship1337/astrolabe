/**
 * The built `astl` binary, spawned against temp files as a user would run it. dist/ is rebuilt first when it is older
 * than the sources (`pnpm check` builds before testing anyway).
 */

import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtInDefinitions } from '@astl/components/definitions';
import { createEngine } from '@astl/engine';
import { beforeAll, describe, expect, it, vi } from 'vitest';

// Every test spawns the CLI, which slows down a lot under machine load.
vi.setConfig({ testTimeout: 60_000 });

const pkg = fileURLToPath(new URL('..', import.meta.url));
const root = join(pkg, '../..');
const cli = join(pkg, 'dist/cli.js');
const fixtures = join(root, 'packages/components/src');

/** Newest change to the shipped sources (tests are not part of the binary). */
function newest(dir: string): number {
  return Math.max(
    ...readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.endsWith('.test.ts'))
      .map((e) => statSync(join(e.parentPath, e.name)).mtimeMs),
  );
}

beforeAll(() => {
  // This package only (against the dependencies' built declarations), so work in progress elsewhere cannot block it.
  if (!existsSync(cli) || newest(join(pkg, 'src')) > statSync(cli).mtimeMs) {
    execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', pkg], { stdio: 'inherit' });
  }
}, 120_000);

function astl(args: readonly string[], env: Readonly<Record<string, string>> = {}) {
  const run = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...env },
  });
  return { code: run.status, stdout: run.stdout, stderr: run.stderr };
}

function temp(files: Readonly<Record<string, string>> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'astl-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

const NO_CORRECT = `<astl-doc lang="pl">
  <astl-choice id="q1">
    <astl-prompt>Ile nóg ma pająk?</astl-prompt>
    <astl-option id="a">Sześć</astl-option>
    <astl-option id="b">Dziesięć</astl-option>
  </astl-choice>
</astl-doc>`;

const VALID = `<astl-doc lang="pl">
  <p>Lis to <astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>Ile nóg ma pająk?</astl-prompt>
    <astl-option id="a">Sześć</astl-option>
    <astl-option id="b" correct>Osiem</astl-option>
  </astl-choice>
</astl-doc>`;

const page = (...docs: string[]) => `<!doctype html>
<html lang="pl">
  <head><script type="module" src="astrolabe.js"></script></head>
  <body>${docs.map((d) => `\n    <astl-player locale="pl">${d}</astl-player>`).join('')}
  </body>
</html>`;

describe('astl validate', () => {
  it('Given a choice without a correct option, When validated with --locale pl, Then it prints the Polish issue and exits 1', () => {
    const dir = temp({ 'lesson.html': NO_CORRECT });
    const run = astl(['validate', join(dir, 'lesson.html'), '--locale', 'pl']);
    expect(run.stdout).toContain('Pytanie q1 nie ma poprawnej odpowiedzi.');
    expect(run.stdout).toContain('error CHOICE_CORRECT_MISSING at astl-doc > astl-choice#q1');
    expect(run.code).toBe(1);
  });

  it('a valid source: ok, exit 0', () => {
    const dir = temp({ 'lesson.html': VALID });
    const run = astl(['validate', join(dir, 'lesson.html')]);
    expect(run.stdout).toBe(`${join(dir, 'lesson.html')}: ok\n`);
    expect(run.code).toBe(0);
  });

  it('warnings only: printed, exit 0', () => {
    const run = astl([
      'validate',
      join(fixtures, 'gap/fixtures/gap-sanitised/source.html'),
      '--locale',
      'en',
    ]);
    expect(run.stdout).toContain('warning ELEMENT_REMOVED at astl-doc > p[1] > script[1]');
    expect(run.stdout).toContain('Element script is not allowed and was removed.');
    expect(run.code).toBe(0);
  });

  it('takes the locale from LANG when --locale is not given', () => {
    const dir = temp({ 'lesson.html': NO_CORRECT });
    expect(astl(['validate', join(dir, 'lesson.html')], { LANG: 'pl_PL.UTF-8' }).stdout).toContain(
      'Pytanie q1 nie ma poprawnej odpowiedzi.',
    );
    expect(astl(['validate', join(dir, 'lesson.html')], { LANG: 'C' }).stdout).toContain(
      'Question q1 has no correct answer.',
    );
  });

  it('--json: one report per document with codes, params, locations and messages', () => {
    const dir = temp({ 'a.html': NO_CORRECT, 'b.html': VALID });
    const run = astl(['validate', '--json', '--locale', 'pl', join(dir, 'a.html'), join(dir, 'b.html')]);
    expect(run.code).toBe(1);
    expect(JSON.parse(run.stdout)).toEqual([
      {
        file: join(dir, 'a.html'),
        document: 1,
        ok: false,
        issues: [
          {
            code: 'CHOICE_CORRECT_MISSING',
            severity: 'error',
            namespace: 'astl.choice',
            params: { id: 'q1' },
            at: { page: null, element: 'q1', tag: 'astl-choice', path: 'astl-doc > astl-choice#q1' },
            message: 'Pytanie q1 nie ma poprawnej odpowiedzi.',
          },
        ],
      },
      { file: join(dir, 'b.html'), document: 1, ok: true, issues: [] },
    ]);
  });

  it('an HTML page: checks every <astl-doc> inside it on its own', () => {
    const dir = temp({ 'page.html': page(VALID, NO_CORRECT) });
    const run = astl(['validate', join(dir, 'page.html'), '--locale', 'pl']);
    expect(run.stdout).toContain(`${join(dir, 'page.html')} [1]: ok`);
    expect(run.stdout).toContain(`${join(dir, 'page.html')} [2]: error CHOICE_CORRECT_MISSING`);
    expect(run.code).toBe(1);
  });

  it('a source with content outside <astl-doc> is reported as it is', () => {
    const dir = temp({ 'lesson.html': `<p>Intro</p>\n${VALID}` });
    const run = astl(['validate', join(dir, 'lesson.html'), '--locale', 'en']);
    expect(run.stdout).toContain('error DOC_ROOT_INVALID');
    expect(run.code).toBe(1);
  });

  it('a missing file: reported on stderr, exit 1', () => {
    const run = astl(['validate', '/nowhere/lesson.html']);
    expect(run.stderr).toContain('/nowhere/lesson.html');
    expect(run.code).toBe(1);
  });
});

describe('astl compile', () => {
  const SECRET = 'a-compile-secret-for-tests';
  /** compile with the required flags; `extra` adds or overrides flags. */
  const compile = (
    source: string,
    dir: string,
    extra: readonly string[] = [],
    env = { ASTL_SECRET: SECRET },
  ) =>
    astl(
      [
        'compile',
        source,
        '--out',
        join(dir, 'public'),
        '--key-out',
        join(dir, 'private/lesson-7.key.json'),
        '--salt',
        'lesson-7',
        ...extra,
      ],
      env,
    );
  const mode = (file: string) => statSync(file).mode & 0o777;

  it('Given --out and --key-out, Then the view and metadata go to --out and the key (mode 0600) only to --key-out', async () => {
    const dir = temp({ 'lesson.html': VALID });
    const run = compile(join(dir, 'lesson.html'), dir);
    expect(run.code).toBe(0);
    const engine = createEngine({ components: builtInDefinitions, secret: SECRET });
    const expected = await engine.compile(VALID, { salt: 'lesson-7' });
    if (!expected.ok) throw new Error('VALID does not compile');
    expect(readdirSync(join(dir, 'public')).sort()).toEqual(['meta.json', 'view.html']);
    expect(readFileSync(join(dir, 'public/view.html'), 'utf8')).toBe(expected.view);
    expect(JSON.parse(readFileSync(join(dir, 'public/meta.json'), 'utf8'))).toEqual(expected.metadata);
    const key = join(dir, 'private/lesson-7.key.json');
    expect(JSON.parse(readFileSync(key, 'utf8'))).toEqual(expected.key);
    expect(mode(key)).toBe(0o600);
    expect(readdirSync(join(dir, 'private'))).toEqual(['lesson-7.key.json']);
    expect(run.stdout).toContain(expected.viewHash);
    expect(run.stderr).toBe(
      `astl compile: ${key} is the answer key: keep it private, never serve it with the view\n`,
    );
    expect(readFileSync(join(dir, 'public/view.html'), 'utf8')).not.toMatch(/ssak|correct|answer=/);
  });

  it('an existing key file readable by others is replaced by a 0600 one', () => {
    const dir = temp({ 'lesson.html': VALID, 'private/lesson-7.key.json': '{}' });
    chmodSync(join(dir, 'private/lesson-7.key.json'), 0o644);
    expect(compile(join(dir, 'lesson.html'), dir).code).toBe(0);
    expect(mode(join(dir, 'private/lesson-7.key.json'))).toBe(0o600);
  });

  it.each([
    ['inside --out', (dir: string) => join(dir, 'public/key.json')],
    ['deeper inside --out', (dir: string) => join(dir, 'public/keys/key.json')],
    ['equal to --out', (dir: string) => join(dir, 'public')],
    ['inside --out through a symlink', (dir: string) => join(dir, 'link/key.json')],
  ])('a --key-out %s is refused before anything is written (exit 2)', (_, keyOut) => {
    const dir = temp({ 'lesson.html': VALID });
    mkdirSync(join(dir, 'public'));
    symlinkSync(join(dir, 'public'), join(dir, 'link'));
    const run = compile(join(dir, 'lesson.html'), dir, ['--key-out', keyOut(dir)]);
    expect(run.stderr).toContain('--key-out must be outside --out');
    expect(run.code).toBe(2);
    expect(readdirSync(join(dir, 'public'))).toEqual([]);
  });

  it.each([
    ['--key-out', ['--out', 'public', '--salt', 'x']],
    ['--salt', ['--out', 'public', '--key-out', 'key.json']],
    ['--out, --key-out, --salt', []],
  ])('missing %s: exit 2 and nothing written', (missing, flags) => {
    const dir = temp({ 'lesson.html': VALID });
    const run = astl(['compile', join(dir, 'lesson.html'), ...flags], { ASTL_SECRET: SECRET });
    expect(run.stderr).toContain(`astl compile: missing ${missing}`);
    expect(run.code).toBe(2);
    expect(existsSync(join(dir, 'public'))).toBe(false);
  });

  it('an empty --salt is refused: every exercise would get the same ids', () => {
    const dir = temp({ 'lesson.html': VALID });
    const run = compile(join(dir, 'lesson.html'), dir, ['--salt', '']);
    expect(run.stderr).toContain('--salt must not be empty');
    expect(run.code).toBe(2);
    expect(existsSync(join(dir, 'public'))).toBe(false);
  });

  it('compiles the one document of an HTML page; --secret-env names the variable', () => {
    const dir = temp({ 'page.html': page(VALID) });
    const run = compile(join(dir, 'page.html'), dir, ['--secret-env', 'MY_KEY'], { MY_KEY: SECRET } as never);
    expect(run.code).toBe(0);
    expect(existsSync(join(dir, 'public/view.html'))).toBe(true);
  });

  it.each([
    ['no secret', {}, 'set ASTL_SECRET to the compile secret'],
    ['a short secret', { ASTL_SECRET: 'short' }, 'at least 16 bytes'],
  ])('%s: exit 2 with a message', (_, env, message) => {
    const dir = temp({ 'lesson.html': VALID });
    const run = compile(join(dir, 'lesson.html'), dir, [], env as never);
    expect(run.stderr).toContain(message);
    expect(run.code).toBe(2);
    expect(existsSync(join(dir, 'public'))).toBe(false);
    expect(existsSync(join(dir, 'private'))).toBe(false);
  });

  it('an invalid source: prints the issues, writes nothing, exit 1', () => {
    const dir = temp({ 'lesson.html': NO_CORRECT });
    const run = compile(join(dir, 'lesson.html'), dir, ['--locale', 'pl']);
    expect(run.stdout).toContain('Pytanie q1 nie ma poprawnej odpowiedzi.');
    expect(run.code).toBe(1);
    expect(existsSync(join(dir, 'public'))).toBe(false);
    expect(existsSync(join(dir, 'private'))).toBe(false);
  });

  it('a page with two documents: exit 1', () => {
    const dir = temp({ 'page.html': page(VALID, VALID) });
    const run = compile(join(dir, 'page.html'), dir);
    expect(run.stderr).toContain('2 <astl-doc> elements');
    expect(run.code).toBe(1);
  });
});

describe('astl conformance', () => {
  it('passes on the built-in fixtures (the default folder)', () => {
    const count = readdirSync(fixtures, { recursive: true, withFileTypes: true }).filter(
      (e) => e.isFile() && e.name === 'source.html',
    ).length;
    const run = astl(['conformance']);
    expect(run.stdout).toContain(`${count} fixtures, 0 failed`);
    expect(run.stdout).not.toContain('wrote');
    expect(run.code).toBe(0);
  });

  it('Given changed goldens, Then the run fails; --update rewrites them and the next run passes', () => {
    const dir = temp();
    cpSync(join(fixtures, 'choice/fixtures/choice-single'), join(dir, 'choice/fixtures/choice-single'), {
      recursive: true,
    });
    const fixture = join(dir, 'choice/fixtures/choice-single');
    for (const golden of ['view.html', 'key.json', 'meta.json', 'issues.json']) {
      writeFileSync(join(fixture, golden), '');
    }
    const created = astl(['conformance', dir]);
    expect(created.stdout).toContain('FAIL choice/fixtures/choice-single');
    expect(created.stdout).toContain('view.html differs from the compiled output');
    expect(created.code).toBe(1);

    expect(astl(['conformance', dir, '--update']).code).toBe(0);
    const view = readFileSync(join(fixtures, 'choice/fixtures/choice-single/view.html'), 'utf8');
    expect(readFileSync(join(fixture, 'view.html'), 'utf8')).toBe(view);
    const again = astl(['conformance', dir]);
    expect(again.stdout).toContain('1 fixtures, 0 failed');
    expect(again.stdout).not.toContain('wrote');
  });

  it('writes missing goldens and reports wrong grading expectations and missing coverage', () => {
    const dir = temp({
      'gap/fixtures/gap-new/source.html':
        '<astl-doc lang="en"><p>Two and two: <astl-gap id="g1" type="number" answer="4"></astl-gap>.</p></astl-doc>',
      'gap/fixtures/gap-new/grading.json': JSON.stringify([
        { name: 'right', answers: { g1: '4' }, expect: { score: 1, max: 1, correct: true } },
        { name: 'wrong expectation', answers: { g1: '5' }, expect: { score: 1, max: 1, correct: true } },
      ]),
    });
    const run = astl(['conformance', dir]);
    expect(run.stdout).toContain('wrote view.html');
    expect(run.stdout).toContain(
      'case "wrong expectation": 0 of 1 (correct: false), expected 1 of 1 (correct: true)',
    );
    expect(run.stdout).toContain('grading.json needs an empty case');
    expect(run.stdout).toContain('grading.json needs a malformed case');
    expect(run.code).toBe(1);
    expect(existsSync(join(dir, 'gap/fixtures/gap-new/key.json'))).toBe(true);
  });

  it("counts a teacher's points in a case that has them, and reports what waits against what it says", () => {
    const answers = { why: 'Because.' };
    const dir = temp({
      'long-answer/fixtures/long-answer-new/source.html':
        '<astl-doc lang="en"><astl-long-answer id="why"><astl-prompt>Why?</astl-prompt><astl-rubric points="2"><astl-model-answer>Because.</astl-model-answer></astl-rubric></astl-long-answer></astl-doc>',
      'long-answer/fixtures/long-answer-new/grading.json': JSON.stringify([
        { name: 'empty', answers: {}, expect: { score: 0, max: 0, correct: false } },
        { name: 'waits', external: {}, answers, expect: { score: 0, max: 0, waiting: 2, correct: false } },
        {
          name: 'given',
          external: { why: { points: 1.5, by: 'teacher' } },
          answers,
          expect: { score: 1.5, max: 2, correct: false },
        },
        { name: 'forgotten', external: {}, answers, expect: { score: 0, max: 0, correct: false } },
      ]),
    });
    const run = astl(['conformance', dir]);
    expect(run.stdout).toContain('case "forgotten": 2 points wait for a teacher, expected 0');
    expect(run.stdout.match(/case "/g)).toHaveLength(1);
    expect(run.code).toBe(1);
  });

  it('a fixture without graded components needs no grading.json: there are no points to cover', () => {
    const dir = temp({
      'gap/fixtures/gap-text-only/source.html':
        '<astl-doc lang="en"><p>Only text, nothing to grade.</p></astl-doc>',
    });
    const run = astl(['conformance', dir]);
    expect(run.stdout).toContain('1 fixtures, 0 failed');
    expect(run.stdout).not.toContain('grading.json');
    expect(run.code).toBe(0);
    // A graded one still needs it.
    writeFileSync(
      join(dir, 'gap/fixtures/gap-text-only/source.html'),
      '<astl-doc lang="en"><p>Two and two: <astl-gap id="g1" type="number" answer="4"></astl-gap>.</p></astl-doc>',
    );
    const graded = astl(['conformance', dir, '--update']);
    expect(graded.stdout).toContain('grading.json is missing');
    expect(graded.code).toBe(1);
  });

  it('Given the components installed from npm, Then their fixtures in node_modules are checked, and folders named node_modules or dist inside the folder are not', () => {
    const installed = join(temp(), 'node_modules/@astl/components/src');
    for (const at of ['', 'dist/', 'node_modules/other/']) {
      cpSync(join(fixtures, 'gap/fixtures/gap-basic'), join(installed, `${at}gap/fixtures/gap-basic`), {
        recursive: true,
      });
    }
    const run = astl(['conformance', installed]);
    expect(run.stdout).toContain('ok   gap/fixtures/gap-basic\n');
    expect(run.stdout).toContain('1 fixtures, 0 failed');
    expect(run.code).toBe(0);
  });

  it('a folder named against the convention fails', () => {
    const dir = temp();
    cpSync(join(fixtures, 'gap/fixtures/gap-basic'), join(dir, 'gap/fixtures/basic'), { recursive: true });
    const run = astl(['conformance', dir]);
    expect(run.stdout).toContain('the folder name must start with "gap-"');
    expect(run.code).toBe(1);
  });
});

describe('usage', () => {
  it.each([
    [[], 2, 'Usage:'],
    [['--help'], 0, 'Usage:'],
    [['lint'], 2, 'unknown command "lint"'],
    [['validate'], 2, 'missing or extra arguments'],
    [['validate', 'a.html', '--fix'], 2, "Unknown option '--fix'"],
    [['compile', 'a.html'], 2, 'missing --out, --key-out, --salt'],
    [['compile', '--out', 'x', '--key-out', 'k', '--salt', 's'], 2, 'missing or extra arguments'],
  ])('astl %j: exit %i', (args, code, text) => {
    const run = astl(args);
    expect(run.stdout + run.stderr).toContain(text);
    expect(run.code).toBe(code);
  });
});
