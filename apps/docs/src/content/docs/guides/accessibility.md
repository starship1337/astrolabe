---
title: Accessibility
description: What the player and the built-in components guarantee (WCAG 2.2 AA), and how to keep it in your own components.
---

Astrolabe targets WCAG 2.2 AA in every part a student or an author touches. This page lists what you get without doing
anything, and what to keep when you write your own component or theme.

## What the player guarantees

**Keyboard.** Everything works with the keyboard alone: Tab through gaps, options and buttons, arrow keys inside a
group of radio buttons, Space to tick a checkbox, Enter on buttons. A drop-down list opens with Space, Enter or the
arrow keys, typing jumps to an option, Enter picks it and Escape closes it. Escape closes the "Hand in anyway?"
question. The end-to-end tests solve every example with the keyboard only.

**Native controls.** Gaps are `<input>` elements, closed questions are a `<fieldset>` with a `<legend>` and native
radio buttons or checkboxes, actions are `<button>` elements. A "Check" button that cannot be used right now is
`aria-disabled` and stays focusable, so screen reader users can still find it. The drop-down of `<astl-select>` is
the WAI-ARIA select-only combobox, so its list can follow the look: the focus stays on the field, the option in focus
is its active descendant and the pick is the field's value; `native` brings back the browser's own select.

**Verdicts never by colour alone.** Every verdict has an icon, a word and a border style: solid for correct, double for
partly correct, dashed for not yet, dotted for no answer. In gaps the word is linked to the field with
`aria-describedby`; incorrect fields also get `aria-invalid`.

**One live region.** Each player has one polite live region. It announces the result after a check or a hand-in (score,
counts per verdict, pass or not), a new one with [points from a teacher](/reference/player/#points-from-a-teacher) too,
the minutes left at 5 and 1 minute before a deadline, the time running out, and loading or grading problems.

**Focus management.** Going to another page moves the focus to the page heading. Handing in moves it to the result.
The question before a hand-in with empty answers, or before "Start over" takes what a student wrote or drew, takes the
focus, and Escape returns it to the button. The line about work brought back (`persist`) goes only as a page turns, so it
never moves a question under the student's hands.

**Structure.** Page headings are `<h2>`; a page without a label gets a generated "Page 2" heading that is visually
hidden but still in the accessibility tree and still takes the focus ([untitled pages](/reference/player/#untitled-pages)); the page progress is a `<nav>` with a list, the current page marked with
`aria-current="step"` and each page's state in words ("Page 2, partly answered"). The
[time left](/reference/player/#time-left) is a labelled `role="timer"` that stays on the screen while the page scrolls,
and nothing that takes the focus stays under it; its last five minutes differ by more than colour in high contrast and
forced colours. While loading, the player is `aria-busy`.

**Reference sheets.** The [sheets](/reference/player/#reference-sheets) are a tab beside the table of contents (the
WAI-ARIA tabs pattern: arrow keys, Home and End), a list of buttons and, once one is open, a region named by its title,
which takes the focus. The drawer and "Enlarge" are modal dialogs: Escape closes them and the focus goes back where it
was. A sheet taller than its panel is a stop of the keyboard, so the arrow keys scroll it. What the player announces, such as
the last minute before a deadline, is announced in an open dialog too.

**Diagrams.** A [diagram](/reference/content-format/#diagrams) is a list named by its shape and its number of boxes,
each box an item in reading order with how it hangs on the others said after its words ("leads to: Condensation",
"branch of: igneous"); those words are in the UI language and marked with it, as a verdict word is. Its lines are
hidden from assistive technology, and the Tab order follows the reading order. A shape that does not fit takes its
narrow form, a column or an outline.

**Charts.** A [chart](/reference/content-format/#charts) is drawn from its table, which is its text alternative: a
screen reader hears a one-line summary in the UI language ("Bar chart, 4 categories, 1 series"), then the table with
its caption and its fields; the drawing is hidden from it, and so is the caption's copy shown as the chart's title
above it, so the title is heard once. Series differ by pattern (bars, slices) or marker shape
(points) as well as colour, in high contrast and under forced colours too. A table behind "Show data" is a button
with `aria-expanded` and `aria-controls`; `data="hidden"` keeps the table for assistive technology only, where its
exact numbers stand for what others estimate from the drawing. A field in a value cell is the table's: it takes the
keyboard as anywhere, and nothing in the drawing needs a pointer.

**Drawing boards.** The sheet of a [board](/reference/drawings/#the-board) is one stop of the keyboard, named by its
question and described by how much is on it, the tool in hand and what the keys do. A letter picks a tool, the arrow
keys move a cursor over the squares, Space sets a point, a text or a formula there; each step is announced ("Square 5,
4", "Added: line"). So everything can be drawn without a pointer, the pen going from point to point. The rows of buttons
are toolbars with one stop each, and the whole window is a modal dialog: Escape closes it and the focus goes back to its
button. Axes, and the labels of a figure, are set in a named group of fields and buttons under the sheet, which `Enter`
opens and Escape closes; a graph that lies outside its axes, or a formula that has none, is announced too. Space takes the
next corner of what is selected ("Point 1 of 3") for the arrow keys to move. Each figure to choose from is a button with
its name, and Up and Down go from row to row. A drawing is still something to look at: where that would leave a student
out, ask for the same in words too ([`<astl-long-answer>`](/reference/components/astl-long-answer/)), or give a board to
write on alone (`tools="text formula"`). A picture under the drawing must have an `alt`.

**Colouring.** The [colours to paint with](/reference/components/astl-color/) are a radio group, and each has a pattern
as well as a name, drawn on what is painted too; in high contrast and under forced colours the pattern stands alone. The
areas of a picture, or the parts of a circle, are one stop of the keyboard: the arrow keys move along them, Space or
Enter paints, and what is painted is read out with its colour ("Part 3: blue. Parts in this colour: 2"). The parts of a
rectangle are at least 24 pixels wide, as the squares of any grid; an area of a picture is as large as its author draws
it, so leave each room for a finger on a phone, and name it (`label`) by what it shows.

**Figures and graphs.** A [figure](/reference/content-format/#figures-and-graphs) an author draws is an image, and its
name says what is in it: the author's own words or, without them, a description made from the drawing, with its corners,
angles and sides, the ranges of its axes and the points a graph goes through ("Triangle ABC. Angle A: 45°, angle B: 61°,
angle C: ?"). In a narrow column its letters and numbers shrink less than its lines do, so they stay readable.

**Music.** [Music](/reference/content-format/#music) is an image too, named by its author's own words or by a
description made from its notes: the clef, the key and the metre, the notes bar by bar, or how many bars there are where
the notes are many, then the chords and the words that are sung ("Music, treble clef, G major, 3/4 time. Bar 1: quarter
notes D, G, A."). It does not say how high a note is: where that matters, write an `alt`. In a narrow column music
breaks at its bar lines instead of shrinking, and the words under the notes stay as large as the text.

**Formatted answers.** The text of a [formatted answer](/reference/formatted-answers/#the-editor) is a textbox named by
its question and described by how much is written; where the author asks for a number of words, the count is announced
once typing pauses. The tools are a toolbar with one stop, and each has a key. A formula is one letter to the arrow
keys: selected, it is said in words ("Formula 1/2. Enter opens it."), and the focus goes to its field and back to the
text. A drawing is one too ("Drawing, 3 items. Enter opens it, Delete removes it."): its sheet is such a board between
the lines, with the focus on it, and Escape leads to the line after it. In the text and after a hand-in it is an image
that says how much is on it. Undo and redo say so. The whole window is a modal dialog with the question in it.

**Photos and files.** A [question answered with a file](/reference/components/astl-upload/) is worked with buttons alone:
dropping a file on it is one more way, never the only one, and beside the camera there is always a button for a file. Each
step is announced: that the file is being sent, that it is attached, why it is not. How much is sent is a progress bar with
a name. The focus stays in the question as its buttons change. A photo is described by the name of its file, for what is
in it only the student knows. Work on paper is not for everybody: where that would leave a student out, ask for the same
in words too.

**Recordings of a voice.** A [question answered with a recording](/reference/components/astl-recording/) is worked with
buttons alone as well, and says when it begins to record, when it stops, how long the recording is, and when it plays,
pauses and ends. While it records it says nothing more, for the microphone would hear the screen reader: how much time is
left stands beside the drawing of the sound, as text. A recording in which nothing can be heard is pointed out in words.
Some students cannot speak, or not aloud where they sit: a recording made elsewhere can be chosen, and a second question
can ask for the same in writing.

**Comparing an open answer.** A [model answer](/reference/player/#comparing-an-open-answer) follows the student's own in
the reading order, under its name, with nothing to edit in it; a drawing is described as the student's own is. The
criteria are a named group of checkboxes, and what is missing is read out after each tick. The button above them says
whether they show (`aria-expanded`); while it waits for an answer it stays in the Tab order and is described by the reason.

**Scratchpads.** A [scratchpad](/reference/player/#scratchpads) is such a board too. Its button says whether it is open
(`aria-expanded`); that of a task is named after it ("Scratchpad for task 2") and says whether something is on it. The
focus goes to the sheet as it opens and back to the button as it closes. Beside the card it is a region with that name,
over the whole window a modal dialog, in which what the task says comes before the sheet and scrolls with the arrow keys
where there is more of it. As it comes and goes, what the student was reading stays where it was on the screen. After a
hand-in the drawing is described as the student's own answer is.

**Labels.** Each gap has a name such as "Gap 3", in the UI language. A question's legend is its prompt plus a hint
("Choose one answer", "Choose all correct answers").

**Sizes and focus.** Targets are at least 44 by 44 pixels (`--astl-target-min`). The focus ring is 3 pixels wide in
`--astl-focus`, with a 2 pixel offset, and reaches 3:1 against every background.

**Contrast and themes.** Every text pair reaches 4.5:1, and 7:1 in the high-contrast theme; borders, focus rings and
verdict colours reach 3:1. The [token reference](/reference/tokens/#contrast) lists every pair with its ratio. Under
`forced-colors: active` the player uses system colours; under `prefers-reduced-motion: reduce` it does not animate.

**Two languages.** The chrome (buttons, counters, announcements) carries the UI locale in `lang` and `dir`; the
exercise keeps its own `lang` and `dir`. A verdict word inside an English exercise with a Polish UI is marked as
Polish, so screen readers read each part with the right voice.

**Reflow.** Nothing overflows at 320 CSS pixels; long answers in gaps wrap when they are shown read-only.

How it is checked: the component tests render every dataset in every state, theme (light, dark, high contrast),
locale and width (320, 768, 1280) and run axe (0 serious or critical violations), target size, focus and overflow
checks; the end-to-end tests drive the examples with the keyboard and run axe on every page of this site.

## In your own components

The player gives every element a context and a set of helpers. Use them and your component inherits the guarantees
above.

- **Native controls first.** An `<input>`, a `<select>`, radio buttons in a `<fieldset>` give keyboard behaviour,
  focus and screen reader support for free. Put controls that belong together (a radio group) in one shadow root.
- **Name every control.** Use the context's `number` for numbered labels ("Gap 3") and messages from your catalog,
  never text in code.
- **Verdicts: icon, word and border style.** Render them with `renderVerdict(verdict, t, options)` and
  `verdictStyles` from `@astl/player`; pass `lang` and `dir` of the UI locale (the element's `uiLanguage`) when
  the word sits inside content.
- **Announce through the player.** Call `context.announce(message)` (the element's `announce`) instead of adding a
  live region; the player has exactly one.
- **Respect `disabled`.** After a hand-in or in review the player sets `disabled`: show the answer, read only and in
  full, and keep it focusable when it can be long.
- **Targets and focus.** Use `--astl-target-min` for every target and keep the focus ring visible
  (`--astl-focus`, `--astl-focus-width`, `--astl-focus-offset`).
- **Logical CSS and tokens only.** `margin-inline-start`, not `margin-left`, so the layout follows `dir`; colours from
  tokens, so themes and forced colours work.
- **Describe the pattern.** Fill `a11y` in the manifest with the ARIA pattern and the keys that operate it; the
  generated reference shows them to everyone who uses your component.
- **Test it like the built-ins.** Add fixtures in several languages, render them in every state and theme, and run
  axe, a keyboard walk-through and a 320-pixel overflow check.

The [custom component guide](/guides/custom-component/) has a complete element that follows these rules.

## In your page and theme

- Keep the player's region free of fixed overlays and keep the page zoomable.
- When you change tokens, keep the contrast pairs (see [Looks](/guides/looks/#override-tokens-with-css)).
- Set `locale` on `<astl-player>` to the reader's language, and `lang` on `<astl-doc>` to the exercise's language.
