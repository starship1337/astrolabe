# Host app

A small app that uses Astrolabe as a product built on it does: a project of its own, outside this repository's
workspace, that installs `@astl/astrolabe` from npm at a pinned version, with its own pnpm settings and tools. It sees
only what npm users get: the packages' builds and declarations, never the repository's sources.

`pnpm host`, in the repository root, installs the packages about to be released into a copy of it and runs its checks,
so a release breaks this app before it breaks a host's. After each release, CI installs the release from npm into it
and runs them again.

![The student page: an exercise in a grid column beside the host's notes, a hint taken and two gaps checked](screenshots/student.png)

## What the host does

- **The server** ([server/app.ts](server/app.ts), plain `node:http`) serves the Vite build under the strict Content
  Security Policy of the [security checklist](https://astrolabe.starship.education/guides/security/). It renders each
  student page with the exercise's view inside `<astl-player>`, never its answer key, and gives the page one attempt
  with a token that its grading requests carry. It grades with `createGradingHandler` in practice and in test mode.
  It validates the drafts of the author page with `createAuthoring`, in Node; a draft with no errors is saved, can be
  opened again and becomes an exercise students can play.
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
- **In development** ([server/dev.ts](server/dev.ts), `node --run dev`) the same server runs with Vite's dev server
  inside it, in middleware mode: the pages come from their sources and Vite serves every module. It needs no Vite
  config: Vite bundles `@astl/astrolabe`, everything it imports and its lazy chunks (the elements, TipTap) when it
  first starts, so no dependency turns up late (the `smoke:dev` check below).

## Run it

From the repository root, on this checkout's packages:

```sh
pnpm host --keep
```

It prints where it installed the app and how to start it, for example
`cd /tmp/astrolabe-host-XXXXXX/app && PORT=8789 node --run start`: the exercises are at <http://localhost:8789/>, the
author page at <http://localhost:8789/author>. `node --run dev` there starts it with Vite's dev server instead.
`pnpm host --published --keep` does the same with the pinned release from npm. As any host, the folder also runs on
its own, copied anywhere outside this repository: `pnpm install`, `node --run seed`, `node --run build`,
`node --run start`.

## What `pnpm host` checks

[scripts/host.mjs](../../scripts/host.mjs) builds the packages, packs the ten public ones as the release does, copies
this folder into a new folder under the system's temporary folder and points every `@astl/*` package there at the
tarballs (pnpm overrides, so the packages they depend on come from the tarballs too). It installs with this app's own
[pnpm-workspace.yaml](pnpm-workspace.yaml) (versions at least 14 days old, Astrolabe excepted), checks that every
`@astl/*` package installed comes from the tarballs, then runs this app's own scripts, each timed:

| Script | What it checks, and what it would have caught |
|---|---|
| `typecheck` | `tsc` against the installed declarations: bundler resolution, strict, `skipLibCheck` off, no source condition. A declaration that does not compile, a type a host imports that is gone. |
| `seed` | The Node side: the editor defined and constructed without a browser (0.4.0 threw "ResizeObserver is not defined" there), every template in both languages, every exercise compiled. |
| `build` | `vite build`, for production, from the installed packages: an entry or a chunk the packages no longer have. |
| `test` | `node:test`: the seed's steps one by one; the student page holds the view and nothing of the key (typed answers, hints, explanations, feedback, answer attributes); a check in practice gives verdicts, and only for the page that holds the attempt; a test refuses a check and grades one hand-in; drafts are refused with the kit's sentences, saved, opened and saved again; only the build's files are served. |
| `e2e` | Playwright on the built app ([e2e/](e2e/)). The toolbar draws exactly this host's items in its order, read through their parts, and the page heads exactly its actions: an item or an action renamed or gone. Every `::part()` rule of the host's stylesheets reaches an element and changes its style, else the test names the part: a part renamed or removed. The toolbar's end buttons are tab stops of their own; from 48rem the header and the toolbar stay in view; a draft is written, saved, opened after a reload and played. Before any script, the student page holds the view and no key data; a check goes through the server; a hint comes at the top; a test has no Check and its hand-in gives a score. The player in each host layout and the editor at 320, 768 and 1280 px are wider than 0 with no sideways scroll: a player that measures nothing of its content (`container-type: inline-size`, as once) is 0 px wide in the row. Every page fails a test on a console error, a CSP violation or a failed request, such as a lazy chunk missing from the packages. |
| `smoke:dev` | The pages on Vite's dev server, with a fresh Vite cache: every entry of "Elements" inserted once, the preview, every student page, with no failed module request (504 "Outdated Optimize Dep", when Vite meets a dependency late) and no console error. |

`--node` runs the steps up to `test` only, without a browser (ci.yml). `--published` installs the version this app
pins, from npm: no build, no tarballs; `--wait <minutes>` first waits until npm serves that version of all ten
packages, as it may take a few minutes after a publish. `--keep` keeps the folder.

## In CI and in a release

- `ci.yml`, on every pull request and push to main: `pnpm host --node`, beside the quick checks.
- `full.yml`: `pnpm host` with its browser tests, in a job of its own.
- The release: the version pull request runs `scripts/version.mjs`, which versions the packages and moves this app's
  pin to the new version, as a host bumps it. Once `release.yml` has published, its `host` job runs
  `pnpm host --published --wait 15` on that commit: the release itself, from npm.

This app has no lockfile, on purpose: the pin moves before npm has the version, so no committed lockfile could hold
it. Its tools are pinned exactly in package.json, to the repository catalog's versions (`pnpm host` stops when they
differ), and `minimumReleaseAge` keeps out anything younger than 14 days.
