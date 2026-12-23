---
title: "0012 Formatted answers on ProseMirror"
---

- Status: accepted (2026-12-23)

## Context
An answer for the teacher is often more than plain text: a word in bold, a list, a formula inside a sentence, a solution
step by step. A text area cannot show any of it. The only editing engine in Astrolabe was the authors' one:
[0006](/decisions/0006-editor-agnostic-authoring/) keeps engines out of the authoring kit, and
[0011](/decisions/0011-defaults-umbrella-lazy-elements/) lets `@astl/editor-tiptap` alone import TipTap. No player had one.

## Decision
- `<astl-long-answer tools="...">` takes its answer in an editor on ProseMirror, the engine under TipTap. It comes from
  `@tiptap/pm`, in the version the authors' editor has: one engine in an install, not two.
- The engine is loaded with `import()`, with the first formatted answer a student has to write
  (`packages/components/src/long-answer/writing.ts`). Until it is there, and if it never comes, the plain text area takes
  the same answer. An answer that is only shown needs no engine (`written.ts`).
- The answer is [text](/reference/formatted-answers/), never the engine's document. What is stored does not depend on the
  engine, and a person, a server or a model reads it without one.
- The editor has a document model of its own (`text.ts`: paragraphs, two lists, three marks and formulas), and everything
  that is pasted goes through it.

## Why
- The caret, undo, input methods and pasting differ between browsers, on phones most of all. ProseMirror has years of
  work in exactly that. A `contenteditable` without an engine would meet those differences one student at a time.
- Its view works inside a shadow root, so a long answer stays an element like the others.
- Only an exercise with such an answer pays for the engine. The first load of a player stays as it was.

## Rejected
- **The signs of the format in a text area**, with a preview: students would have to learn the signs first.
- **A `contenteditable` of our own**, for the reason above.
- **TipTap in the player:** its extensions and commands are for authors' documents, and none of them is needed here.
- **Another engine:** a second one in every install.
- **The engine's JSON as the answer:** nobody could read it as it is, and every change of the model would need a
  migration of stored answers.

## Consequences
- `@astl/components` depends on `@tiptap/pm`. `scripts/check-boundaries.mjs` allows it there and in `editor-tiptap` only,
  and refuses it in whatever loads with an element, a definition, a descriptor or a list of built-ins.
  `packages/astrolabe/scripts/check-bundles.mjs` checks the same in the built files, and holds the budgets.
- A page with a formatted answer makes one more round trip for its editor. The student can write meanwhile, and goes on in
  the editor where they were.
- The authors' surface stays TipTap in the light DOM: nothing of this decision is about it.
