# Host app

A small app that uses Astrolabe as a product built on it does: a project of its own, outside this repository's
workspace, that installs `@astl/astrolabe` from npm at a pinned version, with its own pnpm settings, lockfile and
tools. It sees only what npm users get: the packages' builds and declarations, never the repository's sources.

`pnpm host`, in the repository root, installs the packages about to be released into a copy of it and runs its checks,
so a release breaks this app before it breaks a host's.

![The student page: an exercise in a grid column beside the host's notes, a hint taken and two gaps checked](screenshots/student.png)

## What the host does

- **The server** ([server/app.ts](server/app.ts), plain `node:http`) serves the Vite build under the strict Content
  Security Policy of the [security checklist](https://astrolabe.starship.education/guides/security/). It renders each
  student page with the exercise's view inside `<astl-player>`, never its answer key, and gives the page one attempt
  with a token that its grading requests carry. It grades with `createGradingHandler` in practice and in test mode.
  It validates the drafts of the author page with `createAuthoring`, in Node, and a draft with no errors becomes an
  exercise students can play.
- **The seed** ([server/seed.ts](server/seed.ts), plain Node, no DOM) defines `<astl-editor>` and `<astl-player>` as
  the pages do, constructs the editor and reads its `authoring` (a server validates with it). It places every
  built-in template, in English and Polish, into an empty document and validates it: each issue reads as a sentence
  in the author's language, and each named starter has no issue at all and compiles. Then it compiles the host's
  exercises ([src/exercises.ts](src/exercises.ts)) into `data/exercises.json`, which only the server reads.
- **The author page** ([author.html](author.html), [src/author.ts](src/author.ts)) sets `<astl-editor>` up as
  [src/editor-options.ts](src/editor-options.ts) says, the options the seed defines in Node too:
  - a `toolbarLayout` of its own, built from `DEFAULT_TOOLBAR_LAYOUT`: undo and redo first, and no fonts, colours,
    alignment, spacing, clear formatting, layouts or "Mark word";
  - `pageActions` of its own, from `PAGE_ACTIONS`: "Check this page" first, and no "Join";
  - an upload that refuses with `UploadRefused`, in the host's words;
  - "Try it" (the preview, brought into view) and "Save" in the `toolbar-start` and `toolbar-end` slots;
  - `hint-position="top"` for the preview, as students get it.

  Its CSS reaches the editor only through `::part()` and the custom properties the editor documents. On a wide
  screen the host's header and the editor's toolbar stay in view, one under the other, and the editor's side columns
  stop under both: the editor keeps the toolbar's height in `--astl-editor-toolbar-block-size`, and the page keeps the
  header's the same way.
- **The student page** ([student.html](student.html), [src/student.ts](src/student.ts)) gives `<astl-player>` an
  `httpChecker` for its attempt, `hint-position="top"` and host CSS on its parts, in three host layouts
  (`?layout=`): beside notes in a flex row, in a grid column, and in a narrow sidebar.

## Run it

From the repository root, on this checkout's packages:

```sh
pnpm host --keep
```

It prints where it installed the app and how to start it, for example
`cd /tmp/astrolabe-host-XXXXXX/app && PORT=8789 node --run start`: the exercises are at <http://localhost:8789/>, the
author page at <http://localhost:8789/author>. `pnpm host --published --keep` does the same with the pinned release
from npm. As any host, the folder also runs on its own, copied anywhere outside this repository: `pnpm install`,
`node --run seed`, `node --run build`, `node --run start`.

## What `pnpm host` checks

[scripts/host.mjs](../../scripts/host.mjs) builds the packages, packs the ten public ones as the release does, copies
this folder into a new folder under the system's temporary folder and points every `@astl/*` package there at the
tarballs (pnpm overrides, so the packages they depend on come from the tarballs too). It installs with this app's own
[pnpm-workspace.yaml](pnpm-workspace.yaml) (versions at least 14 days old, Astrolabe excepted) and lockfile, checks
that every `@astl/*` package in the lockfile comes from the tarballs, then runs this app's own scripts, each timed:

| Script | What it checks |
|---|---|
| `typecheck` | `tsc` against the installed declarations: bundler resolution, strict, `skipLibCheck` off, no source condition |
| `seed` | the Node side as above: the editor constructed without a browser (0.4.0 threw "ResizeObserver is not defined" there), every template, every exercise |
| `build` | `vite build`, for production, from the installed packages |
| `test` | `node:test`: the seed's steps one by one and its output; the student page holds the view and nothing of the key (typed answers, hints, explanations, feedback, answer attributes); a check in practice gives verdicts, and only for the page holding the attempt; a test refuses a check and grades one hand-in; a draft with errors is refused with the kit's sentences, a valid one is played; only the build's files are served |

`--published` installs the versions this app pins, from npm, with the lockfile as it is: no build, no tarballs.
`--keep` keeps the folder. CI runs `pnpm host` in the `host` job of `ci.yml`, beside the quick checks.

`package.json` pins the latest release, exactly, as a host pins it; the lockfile locks it and the tools.
