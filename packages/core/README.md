# @astl/core

Contracts and types of Astrolabe: content model, manifests, slots, scoring, checker protocol, i18n runtime. No
runtime dependencies.

## Install

```sh
npm install @astl/core
```

## Use

The player's events, the attempt policies and the types every other package shares live here:

```ts
import { PlayerEvent, type Snapshot } from '@astl/core';

const player = document.querySelector('astl-player')!;
player.addEventListener(PlayerEvent.snapshot, (event) => {
  const snapshot = (event as CustomEvent<Snapshot>).detail;
  void fetch('/api/drafts/123', { method: 'PUT', body: JSON.stringify(snapshot) });
});
```

`PRACTICE_POLICY` and `TEST_POLICY` are the policies a grading server starts attempts with, and
`@astl/core/declarations` checks the `style` values authors write.

## This package or @astl/astrolabe

Every Astrolabe package builds on these contracts, and `@astl/astrolabe` brings them along. Install `@astl/core` on
its own when you need only the types and constants: in a backend that stores attempts, or in a component of your own.

Documentation: <https://astrolabe.starship.education/reference/contracts/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
