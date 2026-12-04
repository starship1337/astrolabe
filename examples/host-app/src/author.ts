/**
 * The author page: `<astl-editor>` as this host sets it up (editor-options.ts), with the host's own buttons in the
 * toolbar's ends. "Save" sends the draft to the server, which validates it with the same kit in Node; a draft with no
 * errors is saved and can be played on the student pages. The page then edits that draft (`?draft=<id>`), so a reload
 * opens it again and the next save replaces it.
 */
import { defineEditor, tokensCss } from '@astl/astrolabe/editor';
import { editorOptions } from './editor-options.ts';

/** What the server answers to a saved draft (server/app.ts). */
interface DraftResult {
  readonly saved: boolean;
  readonly id?: string;
  readonly title?: string;
  readonly href?: string;
  readonly errors: number;
  readonly warnings: number;
  readonly issues: readonly { readonly severity: string; readonly message: string }[];
}

const DRAFT = `<astl-doc lang="en"><astl-page id="page-1" label="Air">
<p>Moving air is called <astl-gap id="gap-1" answer="wind"><astl-hint>It turns the sails of a windmill.</astl-hint></astl-gap>.</p>
<astl-choice id="choice-1"><astl-prompt>Which of these rides on the air?</astl-prompt><astl-option id="a" correct>A kite</astl-option><astl-option id="b">A stone</astl-option></astl-choice>
</astl-page></astl-doc>`;

const tokens = new CSSStyleSheet();
tokens.replaceSync(tokensCss(':root'));
document.adoptedStyleSheets = [...document.adoptedStyleSheets, tokens];

defineEditor(editorOptions);

function need<T>(element: T | null, what: string): T {
  if (element === null) throw new Error(`The author page has no ${what}`);
  return element;
}
const editor = need(document.querySelector('astl-editor'), 'editor');
const status = need(document.querySelector<HTMLElement>('.draft-status'), 'status line');
const tryIt = need(document.querySelector<HTMLButtonElement>('[data-action="try"]'), 'Try it button');
const save = need(document.querySelector<HTMLButtonElement>('[data-action="save"]'), 'Save button');
const header = need(document.querySelector<HTMLElement>('.site-header'), 'header');

// The toolbar sticks under the header, whatever the header's height: one row, or more where the status wraps.
new ResizeObserver(([entry]) => {
  const size = entry?.borderBoxSize[0]?.blockSize;
  if (size !== undefined) document.documentElement.style.setProperty('--host-header-block-size', `${size}px`);
}).observe(header);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function say(
  state: 'saved' | 'refused' | 'busy',
  message: string,
  link?: { href: string; text: string },
): void {
  status.dataset.state = state;
  status.textContent = message;
  if (link === undefined) return;
  const a = document.createElement('a');
  a.href = link.href;
  a.textContent = link.text;
  status.append(' ', a);
}

// The preview is the editor's last band: play the draft there and bring it into view, far below a long draft.
tryIt.addEventListener('click', async () => {
  await editor.preview();
  editor.scrollIntoView({ block: 'end' });
  say('busy', 'The preview under the editor plays the draft as students get it.');
});

/** The saved draft this page edits, or null for a new one. */
let draftId = new URLSearchParams(location.search).get('draft');
const draftUrl = (id: string) => `/api/drafts/${encodeURIComponent(id)}`;

async function openDraft(): Promise<void> {
  if (draftId !== null) {
    const response = await fetch(draftUrl(draftId));
    if (response.ok) {
      editor.value = ((await response.json()) as { source: string }).source;
      return;
    }
    say('refused', 'That draft is gone: this server keeps drafts until it restarts.');
    draftId = null;
    history.replaceState(null, '', '/author');
  }
  editor.value = DRAFT;
}

/** Sends the draft: a new one is created, a saved one replaced (or created again when the server forgot it). */
async function send(): Promise<DraftResult> {
  const init = {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: editor.value }),
  };
  if (draftId !== null) {
    const response = await fetch(draftUrl(draftId), { ...init, method: 'PUT' });
    if (response.status !== 404) return (await response.json()) as DraftResult;
  }
  const result = (await (await fetch('/api/drafts', { ...init, method: 'POST' })).json()) as DraftResult;
  if (result.saved && result.id !== undefined) {
    draftId = result.id;
    history.replaceState(null, '', `/author?draft=${encodeURIComponent(result.id)}`);
  }
  return result;
}

save.addEventListener('click', async () => {
  save.disabled = true;
  say('busy', 'Saving…');
  try {
    const result = await send();
    if (result.saved && result.href !== undefined) {
      say('saved', `Saved “${result.title}” with ${plural(result.warnings, 'warning')}.`, {
        href: result.href,
        text: 'Play it as a student',
      });
    } else {
      const first = result.issues.find((issue) => issue.severity === 'error')?.message ?? '';
      say('refused', `Not saved: ${plural(result.errors, 'error')}. ${first}`);
    }
  } catch {
    say('refused', 'Not saved: the server did not answer.');
  } finally {
    save.disabled = false;
  }
});

await openDraft();
