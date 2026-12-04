/**
 * The host's server, plain node:http. It serves the Vite build (or, in development, Vite's dev server: server/dev.ts),
 * renders the student pages with the exercise's view in them, grades through `createGradingHandler`, and validates
 * the author page's drafts with the authoring kit:
 *
 *   GET  /                                  the exercises
 *   GET  /learn/<id>?mode=&layout=          a new attempt, on a page with <astl-player> (mode, layout: demo switches)
 *   GET  /author                            the author page
 *   GET  /assets/*, /favicon.svg            the build's files
 *   POST /api/attempts/<id>/check|submit|hint   grading protocol 1, for the page that holds the attempt's token
 *   POST /api/drafts, PUT /api/drafts/<id>  { source }: the issues; saved and playable when it has no errors
 *   GET  /api/drafts/<id>                   { id, source }: a saved draft, for the author page to open again
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { builtInEditors, createAuthoring } from '@astl/astrolabe/editor';
import {
  createEngine,
  createGradingHandler,
  createMemoryAttemptStore,
  MAX_REQUEST_BYTES,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/astrolabe/server';
import type { ViteDevServer } from 'vite';
import { homePage, LAYOUTS, type Layout, lessonPage, type Mode, render } from './pages.ts';
import { EXERCISES_FILE, type StoredExercise } from './seed.ts';

/** The policy recommended in Astrolabe's security checklist: no inline script or style, nothing from elsewhere. */
export const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";
const POLICIES = { practice: PRACTICE_POLICY, test: TEST_POLICY } as const;
/** The header a student page sends with its grading requests: the token the server gave it with the attempt. */
export const TOKEN_HEADER = 'x-attempt-token';
const TYPES: Readonly<Record<string, string>> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

export interface AppOptions {
  /** Where the seed wrote the exercises. */
  readonly dataDir: string;
  /** The Vite build. */
  readonly distDir: string;
  /** Compiles the drafts authors save. */
  readonly secret: string | Uint8Array;
  /**
   * In development, Vite's dev server in middleware mode: the pages come from their sources, as Vite transforms them,
   * and Vite serves every module; there is no build. They go without the Content Security Policy, which applies to the
   * build: Vite's client styles its error overlay inline.
   */
  readonly vite?: ViteDevServer;
}

export type App = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

function readBuilt(file: string, missing: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    throw new Error(`${file} is missing: ${missing}`);
  }
}

/** The request body as text, or null when it is larger than `limit` bytes. */
async function bodyOf(req: IncomingMessage, limit: number): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function send(
  res: ServerResponse,
  status: number,
  body: string | Buffer,
  headers: Record<string, string>,
): void {
  res.writeHead(status, { 'x-content-type-options': 'nosniff', ...headers });
  res.end(body);
}

const html = (res: ServerResponse, body: string, policy: boolean) =>
  send(res, 200, body, {
    'content-type': 'text/html; charset=utf-8',
    ...(policy ? { 'content-security-policy': CSP } : {}),
    'cache-control': 'no-store',
  });
const json = (res: ServerResponse, status: number, body: unknown) =>
  send(res, status, JSON.stringify(body), {
    'content-type': 'application/json',
    'cache-control': 'no-store',
  });
const text = (res: ServerResponse, status: number, body: string) =>
  send(res, status, body, { 'content-type': 'text/plain; charset=utf-8' });
/** A problem as the grading protocol words it (RFC 9457), for what the host refuses before the handler. */
const problem = (res: ServerResponse, status: number, code: string, title: string) =>
  send(res, status, JSON.stringify({ type: `urn:astrolabe:problem:${code}`, title, status, code }), {
    'content-type': 'application/problem+json',
    'cache-control': 'no-store',
  });

export async function createApp(options: AppOptions): Promise<App> {
  const seeded: StoredExercise[] = JSON.parse(
    readBuilt(join(options.dataDir, EXERCISES_FILE), 'run `node --run seed` first'),
  );
  const exercises = new Map(seeded.map((exercise) => [exercise.id, exercise]));
  const { vite } = options;
  const dist = resolve(options.distDir);
  const built =
    vite === undefined
      ? {
          student: readBuilt(join(dist, 'student.html'), 'run `node --run build` first'),
          author: readBuilt(join(dist, 'author.html'), 'run `node --run build` first'),
        }
      : { student: '', author: '' };
  /** A page's HTML: built, or in development its source as Vite transforms it, read again for each request. */
  const page = async (name: 'student' | 'author', url: string): Promise<string> => {
    if (vite === undefined) return built[name];
    return vite.transformIndexHtml(url, await readFile(new URL(`../${name}.html`, import.meta.url), 'utf8'));
  };

  // One engine: it validates, compiles the drafts (with the secret) and grades (with the keys alone).
  const engine = createEngine({ secret: options.secret });
  // The authoring kit in Node, with the editor's descriptors: it reports what the author page reports.
  const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
  const attempts = createMemoryAttemptStore();
  const grading = createGradingHandler({ engine, attempts, onError: (error) => console.error(error) });
  const tokens = new Map<string, string>();
  /** The sources of the saved drafts, by id; a real host keeps them in its database. */
  const sources = new Map<string, string>();
  let drafts = 0;

  async function learn(res: ServerResponse, id: string, url: URL): Promise<void> {
    const exercise = exercises.get(id);
    if (exercise === undefined) return text(res, 404, 'Unknown exercise');
    // Demo switches. A real host takes the mode from the assignment (the teacher made it a test), never from the URL.
    const mode: Mode = url.searchParams.get('mode') === 'test' ? 'test' : 'practice';
    const asked = url.searchParams.get('layout');
    const layout: Layout = LAYOUTS.find((l) => l === asked) ?? 'grid';
    const attempt = await attempts.create({ key: exercise.key, policy: POLICIES[mode] });
    const token = randomBytes(16).toString('hex');
    tokens.set(attempt.id, token);
    const main = lessonPage({ exercise, mode, layout, attemptId: attempt.id, token });
    html(res, render(await page('student', url.pathname), main), vite === undefined);
  }

  async function grade(
    req: IncomingMessage,
    res: ServerResponse,
    attemptId: string,
    url: URL,
  ): Promise<void> {
    // A real host checks that the signed-in student owns the attempt; this one, that the page it rendered asks.
    const token = tokens.get(attemptId);
    if (token === undefined || req.headers[TOKEN_HEADER] !== token)
      return problem(res, 401, 'unauthorized', 'The attempt could not be identified');
    const body = req.method === 'POST' ? await bodyOf(req, MAX_REQUEST_BYTES) : '';
    if (body === null) return problem(res, 413, 'payload_too_large', 'The body is larger than 256 KiB');
    const headers = new Headers();
    for (const name of ['content-type', 'accept']) {
      const value = req.headers[name];
      if (typeof value === 'string') headers.set(name, value);
    }
    // The handler speaks Fetch's Request and Response, so it runs unchanged on Workers, Deno or Bun.
    const method = req.method ?? 'GET';
    const request = new Request(url, { method, headers, ...(body === '' ? {} : { body }) });
    const response = await grading(request, { attemptId });
    send(res, response.status, await response.text(), Object.fromEntries(response.headers));
  }

  /** Saves a new draft (`id` null) or a saved one again. */
  async function saveDraft(req: IncomingMessage, res: ServerResponse, id: string | null): Promise<void> {
    if (id !== null && !sources.has(id)) return json(res, 404, { message: 'There is no such draft.' });
    if (!req.headers['content-type']?.startsWith('application/json'))
      return json(res, 415, { message: 'Send the draft as JSON.' });
    const body = await bodyOf(req, MAX_REQUEST_BYTES);
    if (body === null) return json(res, 413, { message: 'The draft is too large.' });
    let source: unknown;
    try {
      source = (JSON.parse(body) as { source?: unknown }).source;
    } catch {
      source = undefined;
    }
    if (typeof source !== 'string') return json(res, 400, { message: 'The draft has no source.' });
    const { issues } = authoring.validate(source);
    const listed = issues.map((issue) => ({
      severity: issue.severity,
      message: authoring.describe(issue, source),
    }));
    const errors = issues.filter((issue) => issue.severity === 'error').length;
    const warnings = issues.length - errors;
    if (errors > 0) return json(res, 422, { saved: false, errors, warnings, issues: listed });
    const draftId = id ?? `draft-${++drafts}`;
    const compiled = await engine.compile(source, { salt: draftId });
    if (!compiled.ok) return json(res, 422, { saved: false, errors: 1, warnings, issues: listed });
    const title = authoring.outline(source).pages[0]?.label || 'Untitled draft';
    const { view, viewHash, key, metadata } = compiled;
    sources.set(draftId, source);
    exercises.set(draftId, { id: draftId, title, lang: metadata.lang, viewHash, view, key });
    const href = `/learn/${draftId}`;
    json(res, id === null ? 201 : 200, {
      saved: true,
      id: draftId,
      title,
      href,
      errors,
      warnings,
      issues: listed,
    });
  }

  async function file(res: ServerResponse, pathname: string): Promise<boolean> {
    const type = TYPES[extname(pathname)];
    const path = resolve(dist, `.${pathname}`);
    if (type === undefined || !path.startsWith(`${dist}${sep}`)) return false;
    if (!(await stat(path).catch(() => null))?.isFile()) return false;
    // Vite names the assets by their content: they never change.
    const cache = pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    send(res, 200, await readFile(path), { 'content-type': type, 'cache-control': cache });
    return true;
  }

  return async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      const api = /^\/api\/attempts\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (api?.[1] !== undefined) return await grade(req, res, decodeURIComponent(api[1]), url);
      const draft = /^\/api\/drafts(?:\/([^/]+))?$/.exec(url.pathname);
      if (draft !== null) {
        const id = draft[1] === undefined ? null : decodeURIComponent(draft[1]);
        if (req.method === 'POST' && id === null) return await saveDraft(req, res, null);
        if (req.method === 'PUT' && id !== null) return await saveDraft(req, res, id);
        if (req.method === 'GET' && id !== null) {
          const source = sources.get(id);
          if (source === undefined) return json(res, 404, { message: 'There is no such draft.' });
          return json(res, 200, { id, source });
        }
        return json(res, 405, { message: 'Method not allowed.' });
      }
      if (url.pathname.startsWith('/api/')) return text(res, 404, 'Not found');
      if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'Method not allowed');
      const policy = vite === undefined;
      if (url.pathname === '/')
        return html(res, render(await page('student', '/'), homePage(exercises.values())), policy);
      if (url.pathname === '/author') return html(res, await page('author', '/author'), policy);
      const lesson = /^\/learn\/([^/]+)$/.exec(url.pathname);
      if (lesson?.[1] !== undefined) return await learn(res, decodeURIComponent(lesson[1]), url);
      // In development Vite serves the modules, the styles and public/; it answers what it does not know with a 404.
      if (vite !== undefined) return vite.middlewares(req, res, () => text(res, 404, 'Not found'));
      if (await file(res, url.pathname)) return;
      text(res, 404, 'Not found');
    } catch (error) {
      console.error(error);
      if (!res.headersSent) text(res, 500, 'Internal server error');
    }
  };
}
