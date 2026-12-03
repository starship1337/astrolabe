# HTML + backend with plain Node

| Practice, each question checked | Test, after "Hand in" |
|---|---|
| <img src="screenshots/practice-checked.png" alt="Practice mode with page 1 checked: a verdict on every answer, the sentence's two gaps under the Check they share, the multiple choice under its own" width="400"> | <img src="screenshots/test-handed-in.png" alt="Test mode after Hand in: page 2 with its verdicts and the final score, and no right answers" width="400"> |

The answers never reach the browser. `server.mjs` (Node's `http` module, no framework) compiles `exercise.html` once
at startup, keeps the answer key in memory, serves only the public view and grades through
`@astl/astrolabe/server`: its `createEngine({ secret })` knows every built-in component and look, and the
secret comes from the environment. The example depends on the `@astl/astrolabe` package only.

For hosts whose answers must stay secret: tests, homework that counts, anything a student should not solve by
reading the page source. The server is a starting point for your own backend, in Node or in any language that speaks
the grading protocol. On the docs site: [HTML + backend](https://astrolabe.starship.education/guides/html-with-backend/).

## Run it

```bash
pnpm install
export ASTL_SECRET="$(openssl rand -base64 32)"   # once; store it with your other secrets
pnpm dev:server                                  # builds the packages, then starts the server
```

Open <http://localhost:8787/>. `PORT` changes the port. The secret decides every view and answer key, so generate it
once and keep it stable. Without `ASTL_SECRET` the server warns and uses a random secret for that process only: views
and ids change on every restart.

## What to try

- <http://localhost:8787/?mode=practice>: answer and press a "Check" as often as you like (the first sentence's two
  gaps share one). Each check is a `POST /api/attempts/<id>/check` (with `elements` for the shared one); the server
  grades and sends back the verdicts and the score.
- Open the view the page plays (`/v/<viewHash>.html`, named in the page source): the questions, with opaque ids and no
  answers.
- <http://localhost:8787/?mode=test>: there is no "Check". "Hand in" with nothing answered asks first ("You have 5
  empty answers. Hand in anyway?"). After the hand-in the page shows the verdicts and the score, never the right
  answers, and the attempt is closed.

## What it uses

- `@astl/astrolabe/server`: `createEngine({ secret })` and its `compile`, `createGradingHandler({ engine, attempts })`,
  `createMemoryAttemptStore()`, `PRACTICE_POLICY` and `TEST_POLICY`.
- In the browser, `astrolabe-player.js` and `astrolabe.css` from `dist/cdn/` of `@astl/astrolabe`: the player without
  an engine, as `<astl-player src integrity endpoint>`.

## Files

| File | What it does |
|---|---|
| `server.mjs` | the server: compiles the exercise, starts attempts, serves the page, the view and the player's files, and grades |
| `exercise.html` | the exercise with its answers, read by the server only |

## Routes

| Route | What it does |
|---|---|
| `GET /?mode=practice` (default) or `GET /?mode=test` | starts an attempt and serves a page with `<astl-player src integrity endpoint>` |
| `GET /v/<viewHash>.html` | the compiled view, cached forever (its name is its hash) |
| `GET /astrolabe-player.js`, `/chunks/*.js`, `/astrolabe.css` | the player bundle, its chunks and the tokens: the files of `dist/cdn/` in the `@astl/astrolabe` package (the player has no engine inside) |
| `POST /api/attempts/<id>/check`, `/submit` | grading protocol 1 via `createGradingHandler`, through a 20-line Node to Fetch adapter |

Practice shows a "Check" for each question, one for the gaps of a sentence, and allows any number of checks. Test hides it (a direct `check` gets `403
check_not_allowed`), shows "Hand in", then the score and the verdicts but not the right answers (`reveal: 'score'`),
and accepts one submit (`409 attempt_closed` after it).

`?mode=` is a demo switch so you can try both modes. In production the policy comes from the server-side assignment
(the teacher set this attempt up as a test), never from the URL: otherwise a student could pick practice mode and
check their test answers.

The attempt id comes from this server's own route, `/api/attempts/<id>/<action>`, and is handed to the grading handler
(`grading(request, { attemptId })`); the handler reads only the action from the URL. A real host checks there that the
signed-in student owns the attempt.

Attempts live in memory and are lost on restart. To keep them in your database, implement the three methods of
`AttemptStore` (`get`, `recordCheck`, `recordSubmit`) and pass it to `createGradingHandler`
([AttemptStore](https://astrolabe.starship.education/reference/server/#attemptstore)). The same handler runs on
Hono, Cloudflare Workers, Deno and Bun, which speak `Request` and `Response` directly
([Run it on your platform](https://astrolabe.starship.education/guides/html-with-backend/#run-it-on-your-platform)).

## In Polish

The exercise and the page are in English. Set `locale="pl"` on `<astl-player>` in `server.mjs` for the UI and
`lang="pl"` on `<astl-doc>` in `exercise.html` for the content.
