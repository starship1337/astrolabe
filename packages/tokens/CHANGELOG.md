# @astl/tokens

## 0.5.1

No changes in this release.

## 0.5.0

### Minor Changes

- a749b74: Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.

## 0.4.4

No changes in this release.

## 0.4.3

No changes in this release.

## 0.4.2

No changes in this release.

## 0.4.1

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.3

No changes in this release.

## 0.3.2

No changes in this release.

## 0.3.1

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.3

No changes in this release.

## 0.2.2

No changes in this release.

## 0.2.1

No changes in this release.

## 0.2.0

### Minor Changes

- d3b80e3: Help and checks per question. Practice checks each question on its own by default (`checkScope: 'interaction'`, as in `PRACTICE_POLICY`): every graded question has its own "Check" and verdict, with help or without, and the foot has no Check for everything; `checkScope: 'exercise'` keeps that one Check. Once every question has a result the foot shows the overall result, composed from those checks with no request of its own, and "Start over"; "x checks left" counts the attempt's checks once.
  
  A page can have a Check of its own: `<astl-page check>` ("Check this page") checks all its questions at once, and only a check of a page (or of everything) brings the page's feedback and explanation, never one question's check. A page with help and without `check`, as 0.1 sources have it, gets that Check all the same, and the warning `PAGE_HELP_UNCHECKED`. `AttemptController.check(page)` now comes as a `page-check` change and leaves `result`, `response` and `astl-result` to whole checks and hand-ins; `player.check(id)` takes a page id too.
  
  A hint says what it costs in points ("Hint 1 of 2", "Costs 0.5 points") from the new view attribute `hint-points` (`ElementHelp.hintPoints`), in percent for older views. The editor's card opens with the help for students, its hint cost a select of free, 10%, 25% or 50% of the question's points, shown in points; a page's hints are free (one with a cost from a 0.1 source keeps scoring, with "Make it free"), a hint or the explanation on a page moves into one of its questions with "Move to question...", and the page head has "Check this page".
  
  For hosts: `OutlinePage.check`, `Authoring.setPageCheck(source, check, page?)` and `EditorAdapter.setPageCheck?(check, page?)` (one undo step; a document without pages becomes one page with `check`). The chevron of `nativeSelectCss` takes `--astl-select-arrow-color`, `--astl-select-arrow-size`, `--astl-select-arrow-stroke` and `--astl-select-arrow-inset`.

## 0.1.4

### Patch Changes

- 8d3dc51: Selects keep their arrow off the border: the editor's selects (in the card and in a help box on the page) and the lists of the match fallback draw a chevron of their own, inset from the inline end with room for the text, mirrored in right-to-left text; under forced colours the platform's arrow stays. `nativeSelectCss(selector)` from `@astl/tokens` gives a host's own native selects the same chevron.

## 0.1.3

No changes in this release.

## 0.1.2

No changes in this release.

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.

## 0.1.0

### Minor Changes

- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.
- 871b57a: `<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.
