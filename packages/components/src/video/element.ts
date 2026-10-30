import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { videoManifest } from './manifest.js';
import { videoUiMessages } from './ui-messages.js';

type Provider = 'youtube' | 'vimeo';

/** Where a provider video plays, from its id: YouTube without cookies, Vimeo with do-not-track, both at once. */
const EMBEDS: Readonly<Record<Provider, (id: string) => string>> = {
  youtube: (id) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`,
  vimeo: (id) => `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&dnt=1`,
};

/** A language in the UI language ("English", "angielski"), or its tag when the browser cannot name it. */
function languageName(tag: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(tag) ?? tag;
  } catch {
    return tag;
  }
}

/**
 * `<astl-video>`: the title, then a file in the browser's video player (captions on by default), or a YouTube or Vimeo
 * video behind a Play button: nothing loads from the provider until it is pressed, and then only its privacy-friendly
 * player, sandboxed, which takes the focus. Nothing is answered or stored; a handed-in attempt still plays.
 */
export class VideoElement extends AstlElement {
  static override manifest: ComponentManifest = videoManifest;
  static override messages: readonly MessageCatalog[] = videoUiMessages;

  static override properties: PropertyDeclarations = {
    playing: { state: true },
  };

  static override styles: CSSResultGroup = [
    css`
      .title {
        margin-block: 0 var(--astl-space-2);
        font-weight: 600;
      }
      .frame {
        box-sizing: border-box;
        display: block;
        inline-size: 100%;
        aspect-ratio: 16 / 9;
        border: 0;
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface-raised);
      }
    `,
    // The Play button stands where the provider's player will: a frame with a large play sign and the word; what
    // it loads is said under it (its description, outside it: the name of a button holds all its visible text).
    css`
      .facade {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--astl-space-2);
        margin: 0;
        padding: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        color: var(--astl-ink);
        font: inherit;
        cursor: pointer;
      }
      .facade:hover {
        border-color: var(--astl-accent);
      }
      .facade svg {
        inline-size: 4rem;
        block-size: 4rem;
      }
      .facade circle {
        fill: var(--astl-accent);
      }
      .facade path {
        fill: var(--astl-on-accent);
      }
      .play {
        font-size: 1.25rem;
        font-weight: 600;
      }
      .loads {
        margin-block: var(--astl-space-2) 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
    `,
    blockStyles,
  ];

  /** Whether the student pressed Play on a provider video: only then does its player load. */
  declare protected playing: boolean;

  constructor() {
    super();
    this.playing = false;
  }

  get slotIds(): readonly string[] {
    return [];
  }

  getAnswers(): Answers {
    return {};
  }

  setAnswers(): void {}

  units(): Units {
    return { answered: 0, total: 0 };
  }

  protected override render(): TemplateResult {
    const label = this.stringAttribute('label') ?? '';
    const provider = (['youtube', 'vimeo'] as const).find((name) => this.stringAttribute(name));
    return html`<div part="video">
      <p class="title" part="title" id="title">${label}</p>
      ${provider === undefined ? this.#file() : this.#provider(provider, label)}
    </div>`;
  }

  #file(): TemplateResult {
    const captions = this.stringAttribute('captions');
    const lang = this.stringAttribute('captions-lang') ?? 'en';
    // Captions load with CORS (`crossorigin`), the only way a browser shows them from another origin.
    return html`<video
      class="frame"
      part="player"
      controls
      preload="metadata"
      src=${ifDefined(this.stringAttribute('src') ?? undefined)}
      poster=${ifDefined(this.stringAttribute('poster') ?? undefined)}
      crossorigin=${ifDefined(captions === null ? undefined : 'anonymous')}
      aria-labelledby="title"
    >
      ${
        captions === null
          ? nothing
          : html`<track
              kind="captions"
              src=${captions}
              srclang=${lang}
              label=${languageName(lang, this.context.locale)}
              default
            />`
      }
    </video>`;
  }

  #provider(provider: Provider, label: string): TemplateResult {
    if (this.playing) {
      return html`<iframe
        class="frame"
        part="player"
        src=${EMBEDS[provider](this.stringAttribute(provider) ?? '')}
        title=${label}
        sandbox="allow-scripts allow-same-origin"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>`;
    }
    const ui = this.uiLanguage;
    // Named "Play" and the title, described by what it loads. UI text in the UI language; the title keeps its own.
    return html`<button
        type="button"
        class="frame facade"
        part="play"
        lang=${ui.lang}
        dir=${ui.dir}
        aria-labelledby="play title"
        aria-describedby="loads"
        @click=${() => {
          this.playing = true;
        }}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle cx="32" cy="32" r="32"></circle>
          <path d="M25 19v26l21-13z"></path>
        </svg>
        <span class="play" id="play">${this.t('ui.play')}</span>
      </button>
      <p class="loads" id="loads" lang=${ui.lang} dir=${ui.dir} aria-hidden="true">
        ${this.t('ui.loads', { provider })}
      </p>`;
  }

  protected override updated(changed: PropertyValues): void {
    // The button the student pressed is gone: its player takes the focus.
    if (changed.has('playing') && this.playing) this.renderRoot.querySelector('iframe')?.focus();
  }
}

export const videoElement: ElementRegistration = {
  manifest: videoManifest,
  element: VideoElement,
  messages: videoUiMessages,
};
