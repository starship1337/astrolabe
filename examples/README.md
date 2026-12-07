# Examples

Each way to use Astrolabe, runnable on your machine. Run them from the repository root after `pnpm install`;
`pnpm dev` starts all of them at once and prints their addresses, except the host app, which installs the packages as
a host does (`pnpm host --keep`). Each README says what to try, what the example uses and where its docs are.
`pnpm screenshots:examples` retakes the pictures, except the host app's.

| | Example | Run |
|---|---|---|
| <a href="static-html/"><img src="static-html/screenshots/checked.png" alt="HTML with answers" width="200"></a> | [HTML with answers](static-html/): one static page and one script tag; the browser grades, so the answers are in the page source. | `pnpm dev:static`, then <http://localhost:4317/examples/static-html/> |
| <a href="node-server/"><img src="node-server/screenshots/test-handed-in.png" alt="HTML + backend with plain Node" width="200"></a> | [HTML + backend with plain Node](node-server/): the server keeps the answers and grades, the browser gets only the view; practice and test modes. | `pnpm dev:server` |
| <a href="book/"><img src="book/screenshots/two-pages.png" alt="Book" width="200"></a> | [Book](book/): five pages of reading with questions, two pages side by side on a wide screen. | `pnpm dev:static`, then <http://localhost:4317/examples/book/> |
| <a href="notebook/"><img src="notebook/screenshots/checked.png" alt="Notebook page" width="200"></a> | [Notebook page](notebook/): one page of explanation in the look of a school notebook: squared paper, handwriting, frames drawn by hand, a sticky note and marks around words, in English and Polish. | `pnpm dev:static`, then <http://localhost:4317/examples/notebook/> |
| <a href="tiptap-editor/"><img src="tiptap-editor/screenshots/editor.png" alt="The editor on TipTap" width="200"></a> | [`<astl-editor>` on TipTap](tiptap-editor/): the exercise editor with everything on. | `pnpm dev:tiptap` |
| <a href="editor-textarea/"><img src="editor-textarea/screenshots/editor.png" alt="The editor on a textarea" width="200"></a> | [`<astl-editor>` on a textarea](editor-textarea/): the editor's kit around a plain textarea, the way to plug in an editor you already have. | `pnpm dev:editor` |
| <a href="gallery/"><img src="gallery/screenshots/categorise.png" alt="Gallery" width="200"></a> | [Gallery](gallery/): every component dataset in every state, theme and width, for visual review. | `pnpm dev:gallery` |
| <a href="host-app/"><img src="host-app/screenshots/student.png" alt="Host app" width="200"></a> | [Host app](host-app/): a server, an author page and a student page on `@astl/astrolabe` as npm installs it, in a project of its own; `pnpm host` checks each release candidate through it, and CI each release from npm. | `pnpm host --keep`, then the command it prints |
