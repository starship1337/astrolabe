# @astl/server

Fetch-API grading endpoint for Astrolabe (check and submit) that runs on Node, Deno, Bun and Workers.

## Install

```sh
npm install @astl/server @astl/engine @astl/components @astl/core
```

## Use

```ts
import { builtInDefinitions } from '@astl/components/definitions';
import { PRACTICE_POLICY } from '@astl/core';
import { createEngine } from '@astl/engine';
import { createGradingHandler, createMemoryAttemptStore } from '@astl/server';

const engine = createEngine({ components: builtInDefinitions, secret: process.env.ASTL_SECRET! });
const attempts = createMemoryAttemptStore(); // your database in production (the AttemptStore interface)
const grading = createGradingHandler({ engine, attempts });

// For each student: an attempt with the private key from engine.compile and a policy.
const attempt = await attempts.create({ key: result.key, policy: PRACTICE_POLICY });

// In your router, after checking that the signed-in student owns the attempt:
//   POST /api/attempts/:id/:action  ->  grading(request, { attemptId: id })
```

`grading` takes a `Request` and returns a `Response`, so it fits anything that speaks Request to Response: Hono,
Workers, Deno, Bun.

## This package or @astl/astrolabe

`@astl/astrolabe/server` exports `createEngine` with every built-in component next to `createGradingHandler`. Pick
`@astl/server` to pair the endpoint with an engine you configure yourself.

Documentation: <https://astrolabe.starship.education/reference/server/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
