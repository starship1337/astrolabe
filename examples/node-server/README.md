# HTML + backend with plain Node

The answers never reach the browser. `server.mjs` (Node's `http` module, no framework) compiles `exercise.html` once
at startup, keeps the answer key in memory, serves only the public view and grades through `@astrolabe/server`. See
[HTML + backend](../../docs/guides/html-with-backend.md).

| Route | What it does |
|---|---|
| `GET /?mode=practice` (default) or `GET /?mode=test` | starts an attempt and serves a page with `<astl-player src integrity endpoint>` |
| `GET /v/<viewHash>.html` | the compiled view, cached forever (its name is its hash) |
| `GET /astrolabe-player.js`, `/astrolabe.css` | the player bundle and the tokens from `@astrolabe/cdn` (no engine inside) |
| `POST /api/attempts/<id>/check`, `/submit` | grading protocol 1 via `createGradingHandler`, through a 20-line Node to Fetch adapter |

Practice shows "Sprawdź" and allows any number of checks. Test hides it (a direct `check` gets `403
check_not_allowed`), shows "Oddaj", reveals the score only and accepts one submit (`409 attempt_closed` after it).

`?mode=` is a demo switch so you can try both modes. In production the policy comes from the server-side assignment
(the teacher set this attempt up as a test), never from the URL: otherwise a student could pick practice mode and
check their test answers.

The attempt id comes from this server's own route, `/api/attempts/<id>/<action>`, and is handed to the grading handler
(`grading(request, { attemptId })`); the handler reads only the action from the URL. A real host checks there that the
signed-in student owns the attempt.

## Run it

```bash
corepack pnpm install
corepack pnpm build:examples                     # in the repository root: packages and bundles
export ASTL_SECRET="$(openssl rand -base64 32)"   # once; store it with your other secrets
node examples/node-server/server.mjs
```

Open <http://localhost:8787/>. `PORT` changes the port. The secret decides every view and answer key, so generate it
once and keep it stable. Without `ASTL_SECRET` the server warns and uses a random secret for that process only: views
and ids change on every restart.

Attempts live in memory and are lost on restart. To keep them in your database, implement the three methods of
`AttemptStore` (`get`, `recordCheck`, `recordSubmit`) and pass it to `createGradingHandler`. The same handler runs on
Hono, Cloudflare Workers, Deno and Bun, which speak `Request` and `Response` directly.
