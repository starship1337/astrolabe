/**
 * The built `astl` binary, spawned against temp files as a user would run it. dist/ is rebuilt first when it is older
 * than the sources (`pnpm check` builds before testing anyway).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine } from '@astrolabe/engine';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { beforeAll, describe, expect, it } from 'vitest';

const pkg = fileURLToPath(new URL('..', import.meta.url));
const root = join(pkg, '../..');
const cli = join(pkg, 'dist/cli.js');
const fixtures = join(root, 'packages/interactions/src');

function newest(dir: string): number {
  return Math.max(
    ...readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => statSync(join(e.parentPath, e.name)).mtimeMs),
  );
}

beforeAll(() => {
  if (!existsSync(cli) || newest(join(pkg, 'src')) > statSync(cli).mtimeMs) {
    execFileSync(join(root, 'node_modules/.bin/tsc'), ['-b', pkg], { stdio: 'inherit' });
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

  it('writes view.html, key.json and meta.json exactly as the engine compiles them', async () => {
    const dir = temp({ 'lesson.html': VALID });
    const out = join(dir, 'out');
    const run = astl(['compile', join(dir, 'lesson.html'), '--out', out, '--salt', 'lesson-7'], {
      ASTL_SECRET: SECRET,
    });
    expect(run.code).toBe(0);
    const engine = createEngine({ interactions: [gapDefinition, choiceDefinition], secret: SECRET });
    const expected = await engine.compile(VALID, { salt: 'lesson-7' });
    if (!expected.ok) throw new Error('VALID does not compile');
    expect(readFileSync(join(out, 'view.html'), 'utf8')).toBe(expected.view);
    expect(JSON.parse(readFileSync(join(out, 'key.json'), 'utf8'))).toEqual(expected.key);
    expect(JSON.parse(readFileSync(join(out, 'meta.json'), 'utf8'))).toEqual(expected.metadata);
    expect(run.stdout).toContain(expected.viewHash);
    const view = readFileSync(join(out, 'view.html'), 'utf8');
    expect(view).not.toMatch(/ssak|correct|answer=/);
  });

  it('compiles the one document of an HTML page; --secret-env names the variable', () => {
    const dir = temp({ 'page.html': page(VALID) });
    const run = astl(
      ['compile', join(dir, 'page.html'), '--out', join(dir, 'out'), '--secret-env', 'MY_KEY'],
      {
        MY_KEY: SECRET,
      },
    );
    expect(run.code).toBe(0);
    expect(existsSync(join(dir, 'out/view.html'))).toBe(true);
  });

  it.each([
    ['no secret', {}, 'set ASTL_SECRET to the compile secret'],
    ['a short secret', { ASTL_SECRET: 'short' }, 'at least 16 bytes'],
  ])('%s: exit 2 with a message', (_, env, message) => {
    const dir = temp({ 'lesson.html': VALID });
    const run = astl(['compile', join(dir, 'lesson.html'), '--out', join(dir, 'out')], env);
    expect(run.stderr).toContain(message);
    expect(run.code).toBe(2);
    expect(existsSync(join(dir, 'out'))).toBe(false);
  });

  it('an invalid source: prints the issues, writes nothing, exit 1', () => {
    const dir = temp({ 'lesson.html': NO_CORRECT });
    const run = astl(['compile', join(dir, 'lesson.html'), '--out', join(dir, 'out'), '--locale', 'pl'], {
      ASTL_SECRET: SECRET,
    });
    expect(run.stdout).toContain('Pytanie q1 nie ma poprawnej odpowiedzi.');
    expect(run.code).toBe(1);
    expect(existsSync(join(dir, 'out'))).toBe(false);
  });

  it('a page with two documents: exit 1', () => {
    const dir = temp({ 'page.html': page(VALID, VALID) });
    const run = astl(['compile', join(dir, 'page.html'), '--out', join(dir, 'out')], { ASTL_SECRET: SECRET });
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
    [['compile', 'a.html'], 2, 'missing or extra arguments'],
  ])('astl %j: exit %i', (args, code, text) => {
    const run = astl(args);
    expect(run.stdout + run.stderr).toContain(text);
    expect(run.code).toBe(code);
  });
});
