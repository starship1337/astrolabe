---
title: "Architecture decision records"
description: "The decisions behind Astrolabe, one short record each."
sidebar:
  label: Overview
  order: 0
---

| # | Decision | Status |
|---|---|---|
| [0001](/decisions/0001-source-view-key-metadata/) | The source / view / key / metadata model | accepted, amended |
| [0002](/decisions/0002-contracts-in-core/) | All contracts in `@astl/core`, manifest as the only per-type schema | accepted |
| [0003](/decisions/0003-content-format-1/) | Content format 1: `<astl-doc>`, `<astl-page>`, child elements instead of JSON attributes | accepted |
| [0004](/decisions/0004-answers-and-scoring/) | String answers, slots, three scoring rules, flag semantics | accepted |
| [0005](/decisions/0005-two-usage-modes/) | Two first-class usage modes: HTML with answers, HTML + backend | accepted |
| [0006](/decisions/0006-editor-agnostic-authoring/) | Editor-agnostic authoring kit; no WYSIWYG engine in any package | accepted, amended |
| [0007](/decisions/0007-player-dom/) | Lit custom elements, shadow DOM per element, no answer logic in the player | accepted |
| [0008](/decisions/0008-i18n/) | Own ICU MessageFormat 1 subset; UI locale and content language kept apart | accepted |
| [0009](/decisions/0009-toolchain/) | TypeScript 7, pnpm 12 with a release-age guard, Vitest browser mode, Biome | accepted |
| [0010](/decisions/0010-components-variants-style-templates/) | Components, element versions, presentation variants, host-registered style templates | accepted, amended |
| [0011](/decisions/0011-defaults-umbrella-lazy-elements/) | One install with everything on (the `@astl/astrolabe` umbrella), `<astl-editor>` on TipTap, lazy elements, options replace defaults | accepted, amended |
| [0012](/decisions/0012-formatted-answers-on-prosemirror/) | Students write formatted answers in an editor on ProseMirror, loaded on demand; the answer is text | accepted |
