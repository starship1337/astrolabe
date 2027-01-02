---
title: "HTML + backend (answers stay on the server)"
description: "Compile on your server, send only the view to the browser and grade through two JSON endpoints."
sidebar:
  label: HTML + backend
---

The server compiles the source once, keeps the answer key, and serves only the public view. The browser sends
answers to two JSON endpoints and gets verdicts back. Nothing in the browser can reveal the answers.

```mermaid
flowchart TD
  accTitle: HTML + backend: the answers stay on the server
  accDescr {
    engine.compile turns the author source (with answers) into a view (public HTML) and a key (private JSON). The view
    goes through a CDN or your server to #lt;astl-player src=... endpoint=...#gt;, the key to your database. The player
    posts the answers to /check and /submit under its endpoint (and asks /hint for hints), where engine.grade(key,
    answers) grades them, backed by your database.
  }
  source["author source (with answers)"]
  compile["engine.compile(source, { salt })"]
  view["view (public HTML)"]
  key["key (private JSON)"]
  cdn["CDN / your server"]
  db["your database"]
  player["#lt;astl-player src=... endpoint=...#gt;"]
  grade["engine.grade(key, answers)"]
  source --> compile
  compile --> view
  compile --> key
  view --> cdn
  cdn --> player
  key --> db
  player -->|"POST {endpoint}/check, /submit"| grade
  grade --> db
```

## 1. Compile

```ts
import { createEngine } from '@astl/engine';
import { builtInDefinitions } from '@astl/components/definitions';

const engine = createEngine({
  components: builtInDefinitions, // or only some, e.g. [gapDefinition]
  secret: process.env.ASTL_SECRET!, // >= 16 bytes; keep it stable, it determines every view
});

const result = await engine.compile(source, { salt: exerciseId });
if (!result.ok) {
  for (const issue of result.issues) console.error(engine.describe(issue, 'en'));
} else {
  await db.saveVersion({ viewHash: result.viewHash, view: result.view, key: result.key, metadata: result.metadata });
  await cdn.put(`/v/${result.viewHash}.html`, result.view); // immutable: cache forever
}
```

- With the `@astl/astrolabe` package, `createEngine({ secret })` from `@astl/astrolabe/server` knows every
  built-in component and look, and `@astl/astrolabe/server` also has the grading handler below
  ([quick start](/start/quick-start/#html--backend)).
- `salt` (e.g. the exercise id) makes opaque ids unique per exercise.
- Compiling the same source with the same secret and salt gives the same view and `viewHash`.
- `result.metadata` has page counts, maximum score, element counts and the titles of the reference sheets for your
  catalogue.

## 2. Grade

Implement the [grading protocol](/reference/protocol/): `POST {endpoint}/check`, `POST {endpoint}/submit` and, for
help for students, `POST {endpoint}/hint`. With
`@astl/server` it is one handler on the standard Fetch API:

```ts
import { createGradingHandler, createMemoryAttemptStore } from '@astl/server';

const attempts = createMemoryAttemptStore(); // replace with your database (AttemptStore interface)
const grading = createGradingHandler({ engine, attempts });

// Start an attempt for a student: practice or test policy, from @astl/core.
const attempt = await attempts.create({ key: version.key, policy: TEST_POLICY });

// Hono / Workers / Deno / Bun: anything that speaks Request -> Response. Authorise first (does this student own
// attempt :id?), then pass the attempt you authorised.
app.post('/api/attempts/:id/:action', (c) => grading(c.req.raw, { attemptId: c.req.param('id') }));
```

The host says which attempt a request is for: the handler takes the attempt id only from its second argument (ids
match `[A-Za-z0-9_-]{1,128}`, others get `404`) and reads nothing but the action, the final path segment (`check`,
`submit` or `hint`; anything else is `404`), from the URL. So extra path segments cannot point it at another attempt
than the one your middleware authorised.

The handler refuses `check` under a test policy (`403 check_not_allowed`), counts practice checks against `maxChecks`
(`403 checks_exhausted`), closes checks at the policy's deadline, accepts one submit (`409 attempt_closed` after it; a
submit up to 30 seconds after the deadline still counts, because the player hands in when its countdown ends) and
returns only what the policy reveals. It accepts `Content-Type: application/json` bodies of at most 1 MiB only, and
every response is `no-store`. Store records that do not validate (policy, key, counters, the requested id) and store
or grading failures end in a generic `500 internal_error`; pass `onError(error, request)` to log them.

Plug your own storage in by implementing `AttemptStore` (an `AttemptRecord` is `{ id, key, policy, checksUsed,
submitted, createdAt, hintsUsed? }`, a `Submission` `{ answers, scratchpads?, response }`):

```ts
interface AttemptStore {
  get(id: string): Promise<AttemptRecord | null>;
  /** Count one check and return the record after counting. */
  recordCheck(id: string): Promise<AttemptRecord | null>;
  /** Close the attempt; false when it was already submitted. */
  recordSubmit(id: string, submission: Submission): Promise<boolean>;
  /** Count one hint of a view element or page in `hintsUsed`. Without it, `hint` answers `403 hints_not_allowed`. */
  recordHint?(id: string, element: string): Promise<AttemptRecord | null>;
}
```

Make the writes atomic per attempt (for example `UPDATE ... RETURNING`, or an update conditional on `submitted =
false`), so parallel requests can neither exceed `maxChecks` nor submit twice.

A submission keeps the answers no program grades as well. When a teacher has given them points, grade it once more:
[Points a teacher gives](/reference/server/#points-a-teacher-gives).

Not on JavaScript? Store the key as JSON and port `grade` (about 200 lines); the conformance fixtures in
`packages/components/src/*/fixtures` tell you when your port is right.

## Run it on your platform

The handler is `(request: Request, context: { attemptId }) => Promise<Response>`, so it needs no adapter where the
platform speaks the Fetch API. In each snippet, `engine` and `grading` are the ones from above; authorise the request
before you call `grading`.

**Node** (`node:http`, as in `examples/node-server`): turn the request into a `Request` and write the `Response` back.

```js
import { createServer } from 'node:http';
import { Readable } from 'node:stream';

function toRequest(req) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  // The body is streamed as it arrives; the handler stops reading at its size limit.
  return new Request(new URL(req.url, 'http://localhost'), {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req),
    duplex: 'half',
  });
}

createServer(async (req, res) => {
  const api = /^\/api\/attempts\/([^/]+)\/([^/]+)$/.exec(new URL(req.url, 'http://localhost').pathname);
  if (api === null) return res.writeHead(404).end('Not found');
  // A real host authorises here: is the signed-in student the owner of attempt api[1]?
  const response = await grading(toRequest(req), { attemptId: api[1] });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(8787);
```

**Hono** (Node, Bun, Deno, Workers):

```ts
import { Hono } from 'hono';

const app = new Hono();
app.post('/api/attempts/:id/:action', (c) => grading(c.req.raw, { attemptId: c.req.param('id') }));
export default app;
```

**Cloudflare Workers**: the secret comes from the environment, so create the engine and the handler on the first
request. The memory store lives only as long as one isolate; keep attempts in D1, KV or a Durable Object behind your
own `AttemptStore`.

```ts
import { createEngine } from '@astl/engine';
import { builtInDefinitions } from '@astl/components/definitions';
import { createGradingHandler, createMemoryAttemptStore, type GradingHandler } from '@astl/server';

let grading: GradingHandler | undefined;

export default {
  async fetch(request: Request, env: { ASTL_SECRET: string }): Promise<Response> {
    const api = /^\/api\/attempts\/([^/]+)\/([^/]+)$/.exec(new URL(request.url).pathname);
    if (api === null) return new Response('Not found', { status: 404 });
    grading ??= createGradingHandler({
      engine: createEngine({ components: builtInDefinitions, secret: env.ASTL_SECRET }),
      attempts: createMemoryAttemptStore(), // per isolate only: replace with a durable AttemptStore
    });
    // Authorise first: does the signed-in student own attempt api[1]?
    return grading(request, { attemptId: api[1] ?? '' });
  },
};
```

**Deno** and **Bun** serve `Request` to `Response` functions directly: `Deno.serve(handler)` or
`Bun.serve({ fetch: handler })`, where `handler` routes to `grading` like the Workers snippet.

## 3. Play

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.40/dist/cdn/astrolabe-player.js"></script>
<astl-player locale="en" src="https://cdn.example.com/v/3b1f....html" integrity="3b1f..."
             endpoint="/api/attempts/123"></astl-player>
```

- `src` loads the view; `integrity` (the `viewHash`) makes the player refuse a view that was changed on the way. A
  view on another origin (a CDN) needs a CORS header such as `Access-Control-Allow-Origin`, because the player
  fetches it.
- `endpoint` creates an `httpChecker`. For custom auth headers, set `player.checker = httpChecker({ endpoint, headers })`.
- Set `player.policy` to the attempt's policy so the player shows the right buttons (a "Check" for each question in practice, "Hand in" in
  tests). The server stays authoritative either way.
- `persist` keeps the answers in the student's browser, so a reload loses nothing
  ([Work kept in the browser](/reference/player/#work-kept-in-the-browser)). Where every visit starts an attempt, give
  each policy a `seed` of its own (`{ ...TEST_POLICY, seed: crypto.randomUUID() }`, the same on the server and on the
  page): the next attempt goes on with the answers, and begins empty after a hand-in. Where an attempt has a deadline or
  a number of checks, lead the student back to the one they began instead: a new one would have its time and its checks
  anew.
- `astrolabe-player.js` contains no answer logic and no engine.

All attributes, properties, methods and events: [Player reference](/reference/player/).

## Security checklist

- Never send `result.key` to the browser.
- Authorise `{endpoint}` per student and attempt (cookie or token); the protocol leaves that to you.
- Serve views from a separate origin or with a strict CSP; views contain no scripts, but defence in depth helps.
- Rate-limit `check`, and enforce deadlines on the server (the player's timer is only a display).

The full list, with secrets, salts, integrity and CSP: [Security checklist](/guides/security/).

Runnable example: `examples/node-server` in the repository (`pnpm dev:server` starts it).
