# @astl/devkit

## 0.40.0

### Patch Changes

- @astl/components@0.40.0
  - @astl/core@0.40.0
  - @astl/engine@0.40.0
  - @astl/tokens@0.40.0

## 0.39.1

### Patch Changes

- Updated dependencies [5104b17]
- Updated dependencies [fb40155]
- Updated dependencies [0d5e94a]
- Updated dependencies [f66a545]
- Updated dependencies [3513d1a]
  - @astl/components@0.39.1
  - @astl/engine@0.39.1
  - @astl/tokens@0.39.1
  - @astl/core@0.39.1

## 0.39.0

### Minor Changes

- 5262df9: Points a teacher gives open answers are part of the result, and until then it says how many wait.
  
  - `AttemptPolicy.teacherPoints`: a hand-in's result has `openPoints` then, how many points wait and what each open answer
    with a rubric is worth. An answer that waits is never `incorrect`, and `passed` and the advice by score stay out while
    its points could still change them.
  - `engine.grade(key, answers, { hintsUsed, external })` counts the points a teacher gave (`ExternalScores`) in the score,
    the maximum and those of the page. It throws for points nobody could give. Without `external` a result is as it was.
  - `gradeSubmission` grades a kept submission once more and gives the whole response, as the hand-in did.
  - The player says "2 points wait for your teacher." in the result and what is at stake under each answer, then what the
    teacher gave. `response` on `<astl-player>` shows what a hand-in brought, for answers handed in before or graded again
    since; `load()` takes it too.
  - For a host's stylesheet: `teacher-points` with `teacher-points-waiting` or `teacher-points-given` (`preview-*` on
    `<astl-editor>`).
  - A grading case of a fixture may have `external` and `expect.waiting`.
  - A policy without `teacherPoints` changes nothing. With it, upgrade the grader with the player or before it: an older one
    sends no such points, and an older player shows none.

### Patch Changes

- Updated dependencies [a5741cc]
- Updated dependencies [386decc]
- Updated dependencies [2131ea8]
- Updated dependencies [e3fe0de]
- Updated dependencies [d1cb190]
- Updated dependencies [dbabc35]
- Updated dependencies [222e2fb]
- Updated dependencies [b16f6e7]
- Updated dependencies [c4df787]
- Updated dependencies [97b232a]
- Updated dependencies [10d2d52]
- Updated dependencies [3266291]
- Updated dependencies [5262df9]
- Updated dependencies [023e949]
  - @astl/engine@0.39.0
  - @astl/components@0.39.0
  - @astl/core@0.39.0
  - @astl/tokens@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [384338f]
- Updated dependencies [dce9266]
  - @astl/core@0.38.0
  - @astl/engine@0.38.0
  - @astl/components@0.38.0
  - @astl/tokens@0.38.0

## 0.37.0

### Patch Changes

- Updated dependencies [31f0dc8]
- Updated dependencies [4ed7025]
- Updated dependencies [97e37bc]
- Updated dependencies [b95ee39]
  - @astl/components@0.37.0
  - @astl/core@0.37.0
  - @astl/engine@0.37.0
  - @astl/tokens@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [2b978eb]
- Updated dependencies [f86e279]
  - @astl/core@0.36.0
  - @astl/engine@0.36.0
  - @astl/components@0.36.0
  - @astl/tokens@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [8a39ba4]
- Updated dependencies [a98c94a]
  - @astl/core@0.35.0
  - @astl/engine@0.35.0
  - @astl/components@0.35.0
  - @astl/tokens@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [f509a84]
  - @astl/core@0.34.0
  - @astl/engine@0.34.0
  - @astl/components@0.34.0
  - @astl/tokens@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [fdf456c]
- Updated dependencies [85de573]
- Updated dependencies [1f03752]
- Updated dependencies [0f5a133]
- Updated dependencies [cb24c84]
- Updated dependencies [b0c356d]
- Updated dependencies [2bd4d44]
- Updated dependencies [bdc8203]
  - @astl/components@0.33.0
  - @astl/core@0.33.0
  - @astl/engine@0.33.0
  - @astl/tokens@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [c68ca4f]
- Updated dependencies [40b0527]
- Updated dependencies [af98c24]
- Updated dependencies [d13af30]
- Updated dependencies [04f8e07]
- Updated dependencies [ab74222]
- Updated dependencies [425ed0f]
- Updated dependencies [89d378b]
- Updated dependencies [8f9a2a1]
- Updated dependencies [c7773c8]
- Updated dependencies [34caf7f]
- Updated dependencies [80953d5]
  - @astl/core@0.32.0
  - @astl/engine@0.32.0
  - @astl/components@0.32.0
  - @astl/tokens@0.32.0

## 0.31.2

### Patch Changes

- Updated dependencies [d273bea]
  - @astl/core@0.31.2
  - @astl/components@0.31.2
  - @astl/engine@0.31.2
  - @astl/tokens@0.31.2

## 0.31.1

### Patch Changes

- Updated dependencies [4e8a085]
  - @astl/core@0.31.1
  - @astl/engine@0.31.1
  - @astl/components@0.31.1
  - @astl/tokens@0.31.1

## 0.31.0

### Patch Changes

- Updated dependencies [84aba73]
- Updated dependencies [f80d4e8]
- Updated dependencies [4ec8901]
  - @astl/components@0.31.0
  - @astl/core@0.31.0
  - @astl/engine@0.31.0
  - @astl/tokens@0.31.0

## 0.30.3

### Patch Changes

- @astl/components@0.30.3
  - @astl/core@0.30.3
  - @astl/engine@0.30.3
  - @astl/tokens@0.30.3

## 0.30.2

### Patch Changes

- @astl/components@0.30.2
  - @astl/core@0.30.2
  - @astl/engine@0.30.2
  - @astl/tokens@0.30.2

## 0.30.1

### Patch Changes

- Updated dependencies [4843030]
- Updated dependencies [ac095df]
- Updated dependencies [bcc7e4d]
- Updated dependencies [ea17a9f]
  - @astl/components@0.30.1
  - @astl/core@0.30.1
  - @astl/engine@0.30.1
  - @astl/tokens@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [3728f9f]
  - @astl/core@0.30.0
  - @astl/components@0.30.0
  - @astl/engine@0.30.0
  - @astl/tokens@0.30.0

## 0.29.2

### Patch Changes

- Updated dependencies [afd58c7]
  - @astl/components@0.29.2
  - @astl/core@0.29.2
  - @astl/engine@0.29.2
  - @astl/tokens@0.29.2

## 0.29.1

### Patch Changes

- Updated dependencies [a966f73]
  - @astl/core@0.29.1
  - @astl/components@0.29.1
  - @astl/engine@0.29.1
  - @astl/tokens@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [7182fbb]
  - @astl/core@0.29.0
  - @astl/components@0.29.0
  - @astl/engine@0.29.0
  - @astl/tokens@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [bfb020f]
- Updated dependencies [5b715e4]
- Updated dependencies [4e2e170]
  - @astl/core@0.28.0
  - @astl/engine@0.28.0
  - @astl/components@0.28.0
  - @astl/tokens@0.28.0

## 0.27.1

### Patch Changes

- Updated dependencies [6116148]
  - @astl/components@0.27.1
  - @astl/core@0.27.1
  - @astl/engine@0.27.1
  - @astl/tokens@0.27.1

## 0.27.0

### Patch Changes

- Updated dependencies [562a6ea]
- Updated dependencies [c93c3f6]
  - @astl/components@0.27.0
  - @astl/core@0.27.0
  - @astl/engine@0.27.0
  - @astl/tokens@0.27.0

## 0.26.2

### Patch Changes

- Updated dependencies [190cea0]
- Updated dependencies [e40286d]
  - @astl/engine@0.26.2
  - @astl/components@0.26.2
  - @astl/tokens@0.26.2
  - @astl/core@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [cd32c55]
  - @astl/tokens@0.26.1
  - @astl/components@0.26.1
  - @astl/core@0.26.1
  - @astl/engine@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [36d9737]
  - @astl/core@0.26.0
  - @astl/engine@0.26.0
  - @astl/tokens@0.26.0
  - @astl/components@0.26.0

## 0.25.1

### Patch Changes

- @astl/components@0.25.1
  - @astl/core@0.25.1
  - @astl/engine@0.25.1
  - @astl/tokens@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [4e089ba]
  - @astl/core@0.25.0
  - @astl/engine@0.25.0
  - @astl/tokens@0.25.0
  - @astl/components@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [918c6b6]
  - @astl/core@0.24.0
  - @astl/components@0.24.0
  - @astl/engine@0.24.0
  - @astl/tokens@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [bc6a70e]
  - @astl/core@0.23.0
  - @astl/engine@0.23.0
  - @astl/components@0.23.0
  - @astl/tokens@0.23.0

## 0.22.0

### Minor Changes

- e29be12: Formulas, maths and chemistry. Content may hold `<math>`, a formula in MathML that browsers draw themselves, kept as
  the MathML Core subset of `@astl/core/mathml` (rows, fractions, roots, scripts and limits, prescripts, spaces, tables,
  `menclose` with `top`, `bottom` and `box`); anything else in it goes with a warning. `<astl-latex>` holds a formula in
  LaTeX, mhchem's `\ce{}` and `\pu{}` for chemistry included, and the engine turns it into a `math` element, so views
  hold MathML only. Both sit wherever inline formatting may, the inline children of components included (prompts,
  options, items, clues); text-only children, badges and hand-drawn marks refuse them (`PLACEMENT_INVALID`). The engine
  takes a LaTeX converter as the option `latex`: `latexConverter` of the new entry `@astl/engine/latex` (Temml) converts
  at once, `lazyLatexConverter()` of `@astl/engine` loads it with the first formula (the default of `@astl/astrolabe`'s
  `createEngine` and `defineEditor`; `compile` waits for it). New issues: `LATEX_INVALID` (with the character where the
  LaTeX stops making sense), `LATEX_UNSUPPORTED` (with the command), `LATEX_TOO_COMPLEX`, `LATEX_UNAVAILABLE`. The player
  loads a module of formulas with the views that hold them and with help: it cleans them with the subset and names each by
  a line of text for screen readers (`1/2 + 1/4`, `x² + 1`, `2H₂ + O₂ → 2H₂O`), which elements also use in their
  announcements. Formulas draw in the new token `font-math` (a host's own math face loads only with formulas), with
  fractions in running text at full size and indices never under the small text size. The editor's surface keeps
  formulas as written and draws them; inserting and editing them comes later.

### Patch Changes

- Updated dependencies [e29be12]
  - @astl/core@0.22.0
  - @astl/engine@0.22.0
  - @astl/components@0.22.0
  - @astl/tokens@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [60bd6ae]
  - @astl/core@0.21.0
  - @astl/engine@0.21.0
  - @astl/components@0.21.0
  - @astl/tokens@0.21.0

## 0.20.0

### Patch Changes

- @astl/components@0.20.0
  - @astl/core@0.20.0
  - @astl/engine@0.20.0
  - @astl/tokens@0.20.0

## 0.19.6

### Patch Changes

- @astl/components@0.19.6
  - @astl/core@0.19.6
  - @astl/engine@0.19.6
  - @astl/tokens@0.19.6

## 0.19.5

### Patch Changes

- Updated dependencies [f4f1342]
- Updated dependencies [f89b084]
  - @astl/components@0.19.5
  - @astl/core@0.19.5
  - @astl/engine@0.19.5
  - @astl/tokens@0.19.5

## 0.19.4

### Patch Changes

- Updated dependencies [3d8bdbb]
  - @astl/components@0.19.4
  - @astl/core@0.19.4
  - @astl/engine@0.19.4
  - @astl/tokens@0.19.4

## 0.19.3

### Patch Changes

- Updated dependencies [cc13c3f]
  - @astl/components@0.19.3
  - @astl/core@0.19.3
  - @astl/engine@0.19.3
  - @astl/tokens@0.19.3

## 0.19.2

### Patch Changes

- Updated dependencies [397a1f3]
- Updated dependencies [3af4dab]
  - @astl/components@0.19.2
  - @astl/core@0.19.2
  - @astl/engine@0.19.2
  - @astl/tokens@0.19.2

## 0.19.1

### Patch Changes

- Updated dependencies [d03a27b]
- Updated dependencies [f11078d]
- Updated dependencies [d25bb1b]
  - @astl/components@0.19.1
  - @astl/core@0.19.1
  - @astl/engine@0.19.1
  - @astl/tokens@0.19.1

## 0.19.0

### Patch Changes

- Updated dependencies [e70eae6]
  - @astl/components@0.19.0
  - @astl/core@0.19.0
  - @astl/engine@0.19.0
  - @astl/tokens@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [7fec17b]
- Updated dependencies [e9648a7]
  - @astl/tokens@0.18.1
  - @astl/components@0.18.1
  - @astl/core@0.18.1
  - @astl/engine@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [9238b67]
  - @astl/components@0.18.0
  - @astl/core@0.18.0
  - @astl/engine@0.18.0
  - @astl/tokens@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [6c62454]
  - @astl/components@0.17.0
  - @astl/core@0.17.0
  - @astl/tokens@0.17.0
  - @astl/engine@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [dfc39d5]
- Updated dependencies [21a6797]
- Updated dependencies [20d8e6c]
- Updated dependencies [20d8e6c]
  - @astl/tokens@0.16.0
  - @astl/components@0.16.0
  - @astl/core@0.16.0
  - @astl/engine@0.16.0

## 0.15.0

### Patch Changes

- @astl/components@0.15.0
  - @astl/core@0.15.0
  - @astl/engine@0.15.0
  - @astl/tokens@0.15.0

## 0.14.1

### Patch Changes

- @astl/components@0.14.1
  - @astl/core@0.14.1
  - @astl/engine@0.14.1
  - @astl/tokens@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [db8fa94]
  - @astl/core@0.14.0
  - @astl/components@0.14.0
  - @astl/engine@0.14.0
  - @astl/tokens@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [35372d6]
  - @astl/core@0.13.0
  - @astl/engine@0.13.0
  - @astl/tokens@0.13.0
  - @astl/components@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [563dbca]
  - @astl/tokens@0.12.2
  - @astl/components@0.12.2
  - @astl/core@0.12.2
  - @astl/engine@0.12.2

## 0.12.1

### Patch Changes

- Updated dependencies [179fa9b]
- Updated dependencies [2622e4c]
- Updated dependencies [2a49f59]
  - @astl/components@0.12.1
  - @astl/tokens@0.12.1
  - @astl/core@0.12.1
  - @astl/engine@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [340b244]
  - @astl/core@0.12.0
  - @astl/tokens@0.12.0
  - @astl/components@0.12.0
  - @astl/engine@0.12.0

## 0.11.1

### Patch Changes

- @astl/components@0.11.1
  - @astl/core@0.11.1
  - @astl/engine@0.11.1
  - @astl/tokens@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [9ddd0b7]
  - @astl/core@0.11.0
  - @astl/engine@0.11.0
  - @astl/tokens@0.11.0
  - @astl/components@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [a308fb8]
- Updated dependencies [25dd94f]
  - @astl/core@0.10.0
  - @astl/components@0.10.0
  - @astl/engine@0.10.0
  - @astl/tokens@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [21ae82f]
  - @astl/core@0.9.0
  - @astl/components@0.9.0
  - @astl/engine@0.9.0
  - @astl/tokens@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [33d162e]
- Updated dependencies [10b5c29]
  - @astl/engine@0.8.0
  - @astl/tokens@0.8.0
  - @astl/core@0.8.0
  - @astl/components@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [f106f68]
- Updated dependencies [f6e720d]
- Updated dependencies [8ae6707]
- Updated dependencies [0f89c80]
  - @astl/components@0.7.0
  - @astl/tokens@0.7.0
  - @astl/core@0.7.0
  - @astl/engine@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [839e146]
- Updated dependencies [9f84f15]
  - @astl/core@0.6.0
  - @astl/engine@0.6.0
  - @astl/tokens@0.6.0
  - @astl/components@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [bfcc51b]
- Updated dependencies [206c693]
  - @astl/core@0.5.1
  - @astl/engine@0.5.1
  - @astl/components@0.5.1
  - @astl/tokens@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [a749b74]
- Updated dependencies [fc06f74]
  - @astl/core@0.5.0
  - @astl/engine@0.5.0
  - @astl/tokens@0.5.0
  - @astl/components@0.5.0

## 0.4.4

### Patch Changes

- Updated dependencies [b374609]
  - @astl/core@0.4.4
  - @astl/components@0.4.4
  - @astl/engine@0.4.4
  - @astl/tokens@0.4.4

## 0.4.3

### Patch Changes

- Updated dependencies [d05dd34]
  - @astl/components@0.4.3
  - @astl/core@0.4.3
  - @astl/engine@0.4.3
  - @astl/tokens@0.4.3

## 0.4.2

### Patch Changes

- @astl/components@0.4.2
  - @astl/core@0.4.2
  - @astl/engine@0.4.2
  - @astl/tokens@0.4.2

## 0.4.1

### Patch Changes

- @astl/components@0.4.1
  - @astl/core@0.4.1
  - @astl/engine@0.4.1
  - @astl/tokens@0.4.1

## 0.4.0

### Patch Changes

- @astl/components@0.4.0
  - @astl/core@0.4.0
  - @astl/engine@0.4.0
  - @astl/tokens@0.4.0

## 0.3.3

### Patch Changes

- @astl/components@0.3.3
  - @astl/core@0.3.3
  - @astl/engine@0.3.3
  - @astl/tokens@0.3.3

## 0.3.2

### Patch Changes

- @astl/components@0.3.2
  - @astl/core@0.3.2
  - @astl/engine@0.3.2
  - @astl/tokens@0.3.2

## 0.3.1

### Patch Changes

- @astl/components@0.3.1
  - @astl/core@0.3.1
  - @astl/engine@0.3.1
  - @astl/tokens@0.3.1

## 0.3.0

### Minor Changes

- c85c3b9: A Check for several questions. `<astl-check id for label>` gives the questions it names (`for`: graded questions of its page, block ones too; without it, the inline questions of the run of text right above it) one Check, where practice checks one question at a time: one request for all of them, counted once, and they have no Check of their own; their hints, feedback and "Why?" stay theirs. Its row says how they came out ("2 of 3 correct"), read out, and the focus stays on its button. In a test, and where practice checks everything at once, it does not show. The questions of a run of text that no Check element has share an automatic Check after the last of them when there are two or more (three sentences with a gap each: one Check after the third); a question alone keeps its own. A heading starts a new run.
  
  The protocol takes `CheckRequest.elements` (and `GradeOptions.elements`), at most one of `page`, `element` and `elements`, with the problem codes it had. Upgrade the server with the player or before it: a server before 0.3 grades the whole exercise for such a check, and a 0.3 player then takes only the results of the check's own questions. The engine warns with `CHECK_EMPTY`, `CHECK_TARGET_UNKNOWN`, `CHECK_TARGET_NOT_GRADED`, `CHECK_TARGET_OTHER_PAGE` and `CHECK_TARGET_TWICE`, and writes each check into the view with its questions resolved as opaque ids.
  
  In the editor, "Elements" has "Check button": it goes after the block with the cursor with its `for` filled, drawn as the button with a tag ("3 questions") that marks its questions while selected, and a block of its own. Its card ticks the page's questions and sets the button's text; a question it checks says so in its card and goes there. An automatic Check shows where the player puts it, with "Make it a button". For hosts: `insertCheck(authoring, adapter)` for an insert menu of their own, `OutlinePage.checks` and `automatic`, `OutlineComponent.check`, block kind `check`, `InspectorModel.checkedBy`, the field `check-targets`, and from core `CHECK_TAG`, `checkFor`, `checkParts`, `planChecks`, `checkNodes` and `isCheckable`. Grading cases of the conformance fixtures take `elements`, and two gap fixtures show checks of several questions. The insert menu's Explanation icon is a ring again, not a black disc.

### Patch Changes

- Updated dependencies [c85c3b9]
  - @astl/core@0.3.0
  - @astl/engine@0.3.0
  - @astl/components@0.3.0
  - @astl/tokens@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [4498fa4]
  - @astl/core@0.2.3
  - @astl/components@0.2.3
  - @astl/engine@0.2.3
  - @astl/tokens@0.2.3

## 0.2.2

### Patch Changes

- @astl/components@0.2.2
  - @astl/core@0.2.2
  - @astl/engine@0.2.2
  - @astl/tokens@0.2.2

## 0.2.1

### Patch Changes

- @astl/components@0.2.1
  - @astl/core@0.2.1
  - @astl/engine@0.2.1
  - @astl/tokens@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [d3b80e3]
  - @astl/core@0.2.0
  - @astl/engine@0.2.0
  - @astl/tokens@0.2.0
  - @astl/components@0.2.0

## 0.1.4

### Patch Changes

- Updated dependencies [8d3dc51]
  - @astl/tokens@0.1.4
  - @astl/components@0.1.4
  - @astl/core@0.1.4
  - @astl/engine@0.1.4

## 0.1.3

### Patch Changes

- @astl/components@0.1.3
  - @astl/core@0.1.3
  - @astl/engine@0.1.3
  - @astl/tokens@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [8b65594]
  - @astl/core@0.1.2
  - @astl/components@0.1.2
  - @astl/engine@0.1.2
  - @astl/tokens@0.1.2

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.
- Updated dependencies [2f8247b]
  - @astl/components@0.1.1
  - @astl/core@0.1.1
  - @astl/engine@0.1.1
  - @astl/tokens@0.1.1

## 0.1.0

### Minor Changes

- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.

### Patch Changes

- Updated dependencies [402924c]
- Updated dependencies [97e412c]
- Updated dependencies [47b19e2]
- Updated dependencies [bac3ecb]
- Updated dependencies [ec2a249]
- Updated dependencies [cfa6485]
- Updated dependencies [4611aeb]
- Updated dependencies [6a4f220]
- Updated dependencies [ae90305]
- Updated dependencies [c500ae1]
- Updated dependencies [871b57a]
- Updated dependencies [3a4945c]
- Updated dependencies [1609051]
- Updated dependencies [64af38f]
- Updated dependencies [36059aa]
  - @astl/core@0.1.0
  - @astl/engine@0.1.0
  - @astl/components@0.1.0
  - @astl/tokens@0.1.0
