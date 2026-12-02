# @astl/tokens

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
