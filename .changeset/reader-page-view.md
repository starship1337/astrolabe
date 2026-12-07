---
"@astl/player": minor
"@astl/core": minor
---

Two pages or one in every document of several pages, the reader's choice (#115). The switch "Two pages / One page" (its group now named "Page layout", "Układ stron") shows for an exercise too, wherever a spread fits, and `kind` only sets the view a reader starts in: a book with two pages, an exercise with one. The reader's pick (`book-choice`, kept with `persist`, sent as `astl-book-view`) wins over the kind, for every document. A spread that fits only without the table of contents beside the card folds the contents into their drawer, so with the contents it shows from a player of 1334px (it took 1678px); they come back beside the card when the reader picks one page or the player has room for both. A host that keeps a document on one page sets `book-view="single"`. While two pages show, the player has the custom state `spread` (`astl-player:state(spread)`), so a host can lay its own parts out around the view.
