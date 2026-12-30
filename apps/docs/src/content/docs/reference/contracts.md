---
title: "Contracts"
description: "Every boundary in Astrolabe is a TypeScript interface in @astl/core. This page maps them."
---

Every boundary in Astrolabe is a TypeScript interface in `@astl/core` (no runtime dependencies). Implementations
live in other packages and can be replaced. This page maps the contracts; the source files are the reference.

```mermaid
flowchart TD
  accTitle: The contracts and where they meet
  accDescr {
    ComponentManifest (data, one per type) links to ComponentDefinition (engine side), PlayerElementApi (player side)
    and EditorDescriptor (authoring side), which link to the Engine, #lt;astl-player#gt; and EditorAdapter (your
    WYSIWYG). The Engine sends the view to #lt;astl-player#gt;, and EditorAdapter points to #lt;astl-player#gt; too. The
    Engine links to the AnswerKey, and #lt;astl-player#gt; to the Checker (local or HTTP: grading protocol), which
    grades against the AnswerKey.
  }
  manifest["ComponentManifest<br/>(data, one per type)"]
  definition["ComponentDefinition<br/>(engine side)"]
  elementApi["PlayerElementApi<br/>(player side)"]
  descriptor["EditorDescriptor<br/>(authoring side)"]
  engine["Engine"]
  player["#lt;astl-player#gt;"]
  adapter["EditorAdapter<br/>(your WYSIWYG)"]
  key["AnswerKey"]
  checker["Checker<br/>(local or HTTP: grading protocol)"]
  manifest --- definition
  manifest --- elementApi
  manifest --- descriptor
  definition --- engine
  engine --- key
  elementApi ---- player
  engine -->|view| player
  descriptor --- adapter
  adapter --> player
  player --- checker
  checker -->|grade| key
```

| Contracts (file) | Implemented by | Purpose |
|---|---|---|
| `ComponentManifest`, `AttributeSpec`, `ChildSpec`, `ScoringSpec` (`manifest.ts`) | each component | the only per-type schema: attributes with visibility, children, scoring modes, issue codes, a11y pattern, CSS parts |
| `ComponentDefinition`, `ValidateContext`, `CompileContext`, `SlotSpec` (`definition.ts`) | each component | validate an element, produce slots + keys, produce the public view element |
| `SlotKind`, `NormalisationProfile`, `GradeContext` (`slots.ts`) | engine built-ins + yours | open registry of grading semantics |
| `ScoringRule`, `ScoringGroup`, `ScoringItem` (`scoring.ts`) | engine | all-correct / per-slot / proportional, and the slots that count together as one item |
| `Engine`, `EngineOptions`, `CompileResult`, `ValidationReport` (`engine.ts`) | `@astl/engine` | validate, compile, grade, solution, describe |
| `AnswerKey`, `Metadata`, `Compilation` (`compiled.ts`) | engine | compile outputs; the metadata lists the pages (`pages`) and, when there are any, the reference sheets (`references`) |
| `Answers`, `Scratchpads` (`answers.ts`) | everyone | strings keyed by slot id; drawings by the place of their task |
| `WritingLine`, `readWriting`, `writeWriting`, `writingDrawings` (`writing.ts`, `@astl/core/writing`) | player, engine | the answer of a writing slot, [sign by sign](/reference/formatted-answers/) |
| `DrawingItem`, `readDrawing`, `writeDrawing` (`drawing.ts`, `@astl/core/drawing`) | player, engine | the answer of a drawing slot and an author's [figure](/reference/content-format/#figures-and-graphs), [field by field](/reference/drawings/) |
| `Music`, `readMusic` (`music.ts`, `@astl/core/music`) | engine, player | the notation of an author's [music](/reference/content-format/#music), read into its notes and signs, with what cannot be read and its line |
| `GradeResult`, `GroupResult`, `Solution` (`result.ts`) | engine | what students and hosts see; no key data |
| `ExternalScores`, `OpenPoints` (`result.ts`) | hosts, engine | the [points a teacher gives](/reference/protocol/#points-from-a-teacher) open answers, and what of them is in a result |
| `Checker`, `CheckRequest`, `CheckResponse`, `SubmitRequest`, `SubmitResponse`, `HintRequest`, `HintResponse`, `ResultHelp`, `CheckerError` (`checker.ts`) | `localChecker` (engine), `httpChecker` (player), yours | how a player gets verdicts, hints, feedback texts, explanations, rubrics and advice by score |
| `ProblemDetails`, `ProblemCode`, `ProtocolPath` (`protocol.ts`) | `@astl/server`, yours | HTTP binding of the checker (protocol 1) |
| `AttemptPolicy`, `helpPolicy` (`policy.ts`) | hosts | practice / test / review, navigation, checks, deadline, pass mark, reveal, whether a teacher gives points, and help for students (hints, checks of one interaction, when feedback, explanations and rubrics come), with defaults by mode |
| `ElementHelp`, `Feedback`, help tags (`help.ts`) | engine, player | what a view offers of help, what a checker sends of it |
| `Rubric`, `Criterion`, rubric tags (`rubric.ts`) | engine, player | the [rubric](/reference/content-format/#rubrics-for-open-answers) of an open answer, as a checker sends it |
| `ScoreBand`, `scoreBandOf`, `scoreBandFaults`, score band tags (`score-bands.ts`) | engine, editor | the [advice by score](/reference/content-format/#advice-by-score): the band a score is in, scores in two bands or in none |
| `Snapshot` (`snapshot.ts`) | player | restore an attempt after reload, with the student's scratchpads and the order they saw (`seed`) |
| `PlayerElementApi`, `ElementContext`, `ElementFeedback`, `PlayerEvent` (`player.ts`) | each component element | how `<astl-player>` talks to elements |
| `SourceCompiler` (`player.ts`) | `astrolabe.js`, yours | turns a light-DOM source with answers into a view and a checker (HTML with answers) |
| `EditorDescriptor`, `InspectorField`, `EditorAdapter` (`authoring.ts`) | components; your WYSIWYG | editor-agnostic authoring |
| `Issue`, `IssueLocation`, `EngineIssue` (`issues.ts`) | engine + definitions | validation results as codes + params |
| `MessageCatalog`, `MessageFormatter`, `I18n` (`i18n/types.ts`) | core (`createI18n`, `icuFormatter`) | UI strings, ICU MessageFormat 1 |
| `ElementNode`, `TextNode` (`ast.ts`) | engine | the document tree definitions work on |

## Stability

- Contracts are versioned with the packages (semver). Wire formats carry their own versions: content `format`
  (`<astl-doc format="1">`), element `v`, `AnswerKey.format`, `Snapshot.format`, `PROTOCOL_VERSION`, a drawing's `format`.
- Stored views and keys are immutable. A newer player must render every older view version of its elements;
  `ComponentDefinition.migrations` upgrades old sources.
- Conformance fixtures (`packages/components/src/<type>/fixtures`) are the executable contract for engine ports.
