# @astl/engine

Isomorphic Astrolabe engine: parse, sanitise, validate, compile (view + answer key + metadata) and grade.

## Install

```sh
npm install @astl/engine @astl/components
```

## Use

```ts
import { builtInDefinitions } from '@astl/components/definitions';
import { createEngine } from '@astl/engine';

const engine = createEngine({
  components: builtInDefinitions, // or only some of them
  secret: process.env.ASTL_SECRET!, // at least 16 bytes; keep it stable, it decides every view
});

const result = await engine.compile(source, { salt: 'exercise-42' });
if (!result.ok) {
  for (const issue of result.issues) console.error(engine.describe(issue, 'en'));
}
// result.view: public HTML, result.viewHash: its SHA-256, result.key: private, result.metadata: public facts
```

It uses no Node built-ins, so it runs in the browser and on Node, Deno, Bun and Workers.

## This package or @astl/astrolabe

`@astl/astrolabe/engine` gives the same engine with every built-in component. Pick `@astl/engine` for an explicit
list of components, for example on a server that compiles and grades.

Documentation: <https://astrolabe.starship.education/guides/html-with-backend/> and the API reference at
<https://astrolabe.starship.education/reference/api/astl/engine/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
