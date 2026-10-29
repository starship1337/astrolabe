# Architecture decision records

| # | Decision | Status |
|---|---|---|
| [0001](0001-source-view-key-metadata.md) | The source / view / key / metadata model | accepted |
| [0002](0002-contracts-in-core.md) | All contracts in `@astrolabe/core`, manifest as the only per-type schema | accepted |
| [0003](0003-content-format-1.md) | Content format 1: `<astl-doc>`, `<astl-page>`, child elements instead of JSON attributes | accepted |
| [0004](0004-answers-and-scoring.md) | String answers, slots, three scoring rules, flag semantics | accepted |
| [0005](0005-two-usage-modes.md) | Two first-class usage modes: HTML with answers, HTML + backend | accepted |
| [0006](0006-editor-agnostic-authoring.md) | Editor-agnostic authoring kit; no WYSIWYG engine in any package | accepted |
| [0007](0007-player-dom.md) | Lit custom elements, shadow DOM per element, no answer logic in the player | accepted |
| [0008](0008-i18n.md) | Own ICU MessageFormat 1 subset; UI locale and content language kept apart | accepted |
| [0009](0009-toolchain.md) | TypeScript 7, pnpm 12 with a release-age guard, Vitest browser mode, Biome | accepted |
