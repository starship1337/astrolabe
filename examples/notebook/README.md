# Notebook page

![Step 4 of the notebook page at 1280 px after a check: a bar chart drawn by hand on squared paper, its bars hatched and its labels in handwriting, Ola's bar drawn from the student's 11 and framed in green with a tick](screenshots/checked.png)

One page of explanation in the look of a school notebook, in HTML with answers: squared paper, every text in
handwriting, step numbers in circles, words underlined with a wave, circled or highlighted, a worked example in a frame
drawn by hand with a sticky note beside it, a gap to check in a frame, a bar chart drawn by hand whose last bar the
student draws by typing its number, a "Remember" frame on ruled lines, and a mind map drawn by hand that sums the page
up. The same page in Polish is `pl.html`.

For an explanation that comes before the questions, such as the first page of a lesson or a summary to keep, written
the way a teacher writes on paper. Everything in it is the content format, so an editor can open it and change it.
On the docs site: [A notebook page](https://astrolabe.starship.education/examples/notebook/), with its source.

## Open it

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/notebook/> (English) or <http://localhost:4317/examples/notebook/pl.html>
(Polish). (`pnpm dev` starts every example at once.)

## What to try

- Type the sum of step 3 in the gap and press "Check".
- Type Ola's full tens in the chart's table (step 4): her bar grows as you type, and after "Check" it is framed in
  its verdict.
- Make the window narrower: the worked example and the sticky note stack, the note keeps its tape, the marks are drawn
  again around the words where they now wrap, and the mind map puts its branches on one side, then becomes an outline
  under its centre. On a phone:

<img src="screenshots/phone.png" alt="The first screen of the Polish page on a 390 px wide phone: the frames one under another, the sticky note under the worked example" width="300">

- Switch your system to dark mode: the paper, the frames, the note and the marks follow it.

## What it uses

`astrolabe.js` from `@astl/astrolabe` (`dist/cdn/`), as in [static-html](../static-html/), and in the exercise:

- `paper="squares"` on `<astl-doc>`, and `paper="lines"` on the "Remember" frame.
- Named styles (`<astl-style>`): every text, the headings and the frame titles in `var(--astl-font-hand)`, the step
  numbers as large as the text, and colours from the group palette (`var(--astl-palette-2)`, the red pen).
- `<astl-badge shape="circle" fill="outline">` for the step numbers.
- `<astl-ink>`: a highlight in the title, wavy underlines, a circle.
- `<astl-box variant="sketch">` with a tint, `<astl-box variant="note">` beside it in `<astl-columns>`, and a `soft`
  frame with a solid border of its own (dashed, dotted and double borders are the verdicts' language).
- `<astl-gap>` with its answer.
- `<astl-chart type="bar" variant="sketch">` around a table, its last value a number gap: the student's bar.

The page around the player bundles one handwriting face, Patrick Hand, so it looks the same on every device and its
digits cannot be misread, and sets the content a size up, since a handwriting face reads smaller than print
(`--astl-font-hand` and `--astl-size-content`, see
[The handwriting face](https://astrolabe.starship.education/guides/looks/#the-handwriting-face)). Without it the
player takes the system's handwriting faces.

## Files

- `index.html`, `pl.html`: the page, the script tag, the face and the exercise with its answers, in English and Polish.
- `fonts/`: Patrick Hand's Latin and Latin Extended subsets (WOFF2, from Google Fonts) and its licence, the SIL Open
  Font License 1.1 (`OFL.txt`).
