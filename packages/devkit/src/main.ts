/**
 * The `astl` commands. Issue messages come from the catalogs (`engine.describe` in the chosen UI locale); the rest of
 * the output is for developers and stays English, like the problem titles of the grading protocol.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type ParseArgsConfig, parseArgs } from 'node:util';
import type { Engine, Issue } from '@astrolabe/core';
import { createEngine } from '@astrolabe/engine';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { CONFORMANCE_SECRET, runConformance } from './conformance.js';
import { documentsIn } from './sources.js';

export interface Io {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly env: Readonly<Record<string, string | undefined>>;
}

const processIo: Io = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
  env: process.env,
};

export const USAGE = `Usage:
  astl validate <files...> [--json] [--locale <tag>]
  astl compile <file> --out <dir> [--secret-env <NAME>] [--salt <salt>]
  astl conformance [dir] [--update]

Commands:
  validate     Check exercise sources, or HTML pages with <astl-doc> inside, and print their issues in the
               --locale UI language (default: from LC_ALL / LANG). Exits 1 when a document has errors.
  compile      Compile one source into <dir>/view.html, key.json and meta.json. The secret comes from the
               environment variable named by --secret-env (default ASTL_SECRET), at least 16 bytes.
  conformance  Check the fixture folders under [dir] (default: the built-in interactions' fixtures): goldens,
               determinism, the leak probe and grading cases. Missing goldens are written; --update rewrites
               the ones that differ.
`;

/** The built-in interactions, as the CLI registers them. */
export function builtInEngine(secret: string): Engine {
  return createEngine({ interactions: [gapDefinition, choiceDefinition], secret });
}

/** POSIX message locale (`pl_PL.UTF-8` -> `pl-PL`); English for `C`, `POSIX` or nothing. */
function systemLocale(env: Io['env']): string {
  const raw = env.LC_ALL || env.LC_MESSAGES || env.LANG || '';
  const tag = raw.split(/[.@]/)[0]?.replace(/_/g, '-') ?? '';
  return tag === '' || tag === 'C' || tag === 'POSIX' ? 'en' : tag;
}

function describeIssue(engine: Engine, issue: Issue, locale: string): string {
  const where = issue.at.path === '' ? '' : ` at ${issue.at.path}`;
  return `${issue.severity} ${issue.code}${where}\n  ${engine.describe(issue, locale)}\n`;
}

const label = (file: string, index: number, count: number) => (count > 1 ? `${file} [${index + 1}]` : file);

async function validate(files: readonly string[], options: { json: boolean; locale: string }, io: Io) {
  // Validation does not derive ids, so any secret will do.
  const engine = builtInEngine(CONFORMANCE_SECRET);
  const reports: unknown[] = [];
  let failed = false;
  for (const file of files) {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      io.stderr(`${file}: ${(error as Error).message}\n`);
      failed = true;
      continue;
    }
    const docs = documentsIn(text);
    docs.forEach((doc, index) => {
      const { ok, issues } = engine.validate(doc);
      failed ||= !ok;
      const name = label(file, index, docs.length);
      if (options.json) {
        const described = issues.map((issue) => ({
          ...issue,
          message: engine.describe(issue, options.locale),
        }));
        reports.push({ file, document: index + 1, ok, issues: described });
      } else if (issues.length === 0) {
        io.stdout(`${name}: ok\n`);
      } else {
        for (const issue of issues) io.stdout(`${name}: ${describeIssue(engine, issue, options.locale)}`);
      }
    });
  }
  if (options.json) io.stdout(`${JSON.stringify(reports, null, 2)}\n`);
  return failed ? 1 : 0;
}

async function compile(
  file: string,
  options: { out: string; secretEnv: string; salt: string; locale: string },
  io: Io,
): Promise<number> {
  const secret = io.env[options.secretEnv];
  if (!secret) {
    io.stderr(`astl compile: set ${options.secretEnv} to the compile secret (at least 16 bytes)\n`);
    return 2;
  }
  let engine: Engine;
  try {
    engine = builtInEngine(secret);
  } catch (error) {
    io.stderr(`astl compile: ${(error as Error).message}\n`);
    return 2;
  }
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    io.stderr(`${file}: ${(error as Error).message}\n`);
    return 1;
  }
  const docs = documentsIn(text);
  if (docs.length !== 1) {
    io.stderr(`${file}: ${docs.length} <astl-doc> elements; compile one document at a time\n`);
    return 1;
  }
  const result = await engine.compile(docs[0] as string, { salt: options.salt });
  for (const issue of result.issues) io.stdout(`${file}: ${describeIssue(engine, issue, options.locale)}`);
  if (!result.ok) return 1;
  await mkdir(options.out, { recursive: true });
  await writeFile(join(options.out, 'view.html'), result.view);
  await writeFile(join(options.out, 'key.json'), `${JSON.stringify(result.key, null, 2)}\n`);
  await writeFile(join(options.out, 'meta.json'), `${JSON.stringify(result.metadata, null, 2)}\n`);
  io.stdout(`${file}: wrote view.html, key.json and meta.json to ${options.out} (view ${result.viewHash})\n`);
  return 0;
}

async function conformance(dir: string | undefined, update: boolean, io: Io): Promise<number> {
  const root =
    dir ?? fileURLToPath(new URL('./src/', import.meta.resolve('@astrolabe/interactions/package.json')));
  const outcomes = await runConformance(root, builtInEngine(CONFORMANCE_SECRET), { update });
  for (const outcome of outcomes) {
    io.stdout(`${outcome.failures.length === 0 ? 'ok  ' : 'FAIL'} ${outcome.id}\n`);
    for (const failure of outcome.failures) io.stdout(`       ${failure}\n`);
    for (const file of outcome.written) io.stdout(`       wrote ${file}\n`);
  }
  const failed = outcomes.filter((o) => o.failures.length > 0).length;
  io.stdout(`${outcomes.length} fixtures, ${failed} failed\n`);
  return outcomes.length === 0 || failed > 0 ? 1 : 0;
}

type Command = 'validate' | 'compile' | 'conformance';

const OPTIONS: Readonly<Record<Command, NonNullable<ParseArgsConfig['options']>>> = {
  validate: { json: { type: 'boolean' }, locale: { type: 'string' } },
  compile: {
    out: { type: 'string' },
    'secret-env': { type: 'string' },
    salt: { type: 'string' },
    locale: { type: 'string' },
  },
  conformance: { update: { type: 'boolean' } },
};

/** Runs one command; resolves to the exit code (0 ok, 1 problems found, 2 usage or configuration error). */
export async function main(argv: readonly string[], io: Io = processIo): Promise<number> {
  const [command, ...rest] = argv;
  if (command === undefined || command === 'help' || command === '--help' || command === '-h') {
    (command === undefined ? io.stderr : io.stdout)(USAGE);
    return command === undefined ? 2 : 0;
  }
  if (!Object.hasOwn(OPTIONS, command)) {
    io.stderr(`astl: unknown command "${command}"\n\n${USAGE}`);
    return 2;
  }
  const name = command as Command;
  let values: Readonly<Record<string, string | boolean | (string | boolean)[] | undefined>>;
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args: [...rest],
      options: OPTIONS[name],
      allowPositionals: true,
      strict: true,
    }));
  } catch (error) {
    io.stderr(`astl ${name}: ${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  const locale = typeof values.locale === 'string' ? values.locale : systemLocale(io.env);
  switch (name) {
    case 'validate':
      if (positionals.length === 0) break;
      return validate(positionals, { json: values.json === true, locale }, io);
    case 'compile':
      if (positionals.length !== 1 || typeof values.out !== 'string') break;
      return compile(
        positionals[0] as string,
        {
          out: values.out,
          secretEnv: typeof values['secret-env'] === 'string' ? values['secret-env'] : 'ASTL_SECRET',
          salt: typeof values.salt === 'string' ? values.salt : '',
          locale,
        },
        io,
      );
    case 'conformance':
      if (positionals.length > 1) break;
      return conformance(positionals[0], values.update === true, io);
  }
  io.stderr(`astl ${name}: missing or extra arguments\n\n${USAGE}`);
  return 2;
}
