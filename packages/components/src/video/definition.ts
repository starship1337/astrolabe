import {
  type ComponentDefinition,
  type ElementNode,
  element,
  LANGUAGE_TAG_PATTERN,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { videoManifest } from './manifest.js';
import { videoMessages } from './messages.js';

export type Provider = 'youtube' | 'vimeo';

const PROVIDERS: readonly Provider[] = ['youtube', 'vimeo'];
/** What makes a video a file: its address, and the poster and captions only a file has. */
const FILE: readonly string[] = ['src', 'poster', 'captions'];

/** Video ids: YouTube's 11 letters, digits, `-` and `_`; Vimeo's digits. */
const IDS: Readonly<Record<Provider, RegExp>> = { youtube: /^[\w-]{11}$/, vimeo: /^\d{1,12}$/ };

/** Each provider's sites, as the URL parser writes host names. */
const HOSTS: Readonly<Record<Provider, ReadonlySet<string>>> = {
  youtube: new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
  ]),
  vimeo: new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']),
};

const isProvider = (name: string): name is Provider => (PROVIDERS as readonly string[]).includes(name);
const onProviderSite = (url: URL) => HOSTS.youtube.has(url.hostname) || HOSTS.vimeo.has(url.hostname);

/** YouTube: a share link names the video in its path, a watch link in `v`, the others after their kind. */
function youtubeId(url: URL, path: readonly string[]): string | undefined {
  if (url.hostname === 'youtu.be') return path[0];
  if (path[0] === 'watch') return url.searchParams.get('v') ?? undefined;
  return ['shorts', 'embed', 'live', 'v'].includes(path[0] ?? '') ? path[1] : undefined;
}

/** Vimeo: after `video` or `videos` (player, group and showcase links), in a channel, else first (before a hash). */
function vimeoId(path: readonly string[]): string | undefined {
  const at = path.findIndex((segment) => segment === 'video' || segment === 'videos');
  if (at >= 0) return path[at + 1];
  return path[0] === 'channels' ? path[2] : path[0];
}

/**
 * The video id in what an author gave for a provider: the id itself, or a link to one of its videos (YouTube: watch,
 * share, shorts, embed and live links; Vimeo: video, player, channel, group and showcase links), with or without
 * `https://`. Null for anything else, a link to another site included. Only the id is kept: a link's start time and
 * tracking parameters go.
 */
export function videoId(provider: Provider, value: string): string | null {
  const text = value.trim();
  const pattern = IDS[provider];
  if (pattern.test(text)) return text;
  const url = URL.parse(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  if (url === null || !/^https?:$/.test(url.protocol) || !HOSTS[provider].has(url.hostname)) return null;
  const path = url.pathname.split('/').filter((segment) => segment !== '');
  const id = provider === 'youtube' ? youtubeId(url, path) : vimeoId(path);
  return id !== undefined && pattern.test(id) ? id : null;
}

/**
 * Whether a file address can be an mp4 or webm video: its file name ends in `.mp4` or `.webm`, or has no extension
 * (an upload's address may have none), and it is no page of a provider's site.
 */
function isVideoFile(src: string): boolean {
  const url = URL.parse(src, 'https://relative.invalid/');
  if (url === null || onProviderSite(url)) return false;
  const name = url.pathname.split('/').at(-1) ?? '';
  return !/\.[a-z\d]+$/i.test(name) || /\.(?:mp4|webm)$/i.test(name);
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  if ((kit.stringAttr(el, 'label') ?? '').trim() === '') ctx.report('VIDEO_LABEL_MISSING', { id });
  const files = FILE.filter((name) => kit.urlAttr(el, name) !== null);
  const providers = PROVIDERS.filter((name) => (kit.stringAttr(el, name) ?? '').trim() !== '');
  const [provider] = providers;
  // Two providers, or a provider with a file's attributes: name the first two.
  const clash: readonly string[] =
    providers.length > 1 ? providers : provider === undefined ? [] : [...files, provider];
  if (clash.length > 1) {
    ctx.report('VIDEO_SOURCE_BOTH', { id, first: clash[0] ?? '', second: clash.at(-1) ?? '' });
  } else if (provider !== undefined) {
    const value = kit.stringAttr(el, provider) ?? '';
    if (videoId(provider, value) === null) ctx.report('VIDEO_LINK_INVALID', { id, provider, value });
  } else {
    const src = kit.urlAttr(el, 'src');
    if (src === null) ctx.report('VIDEO_SOURCE_MISSING', { id });
    else if (!isVideoFile(src)) ctx.report('VIDEO_FILE_TYPE', { id, url: src });
    const lang = kit.stringAttr(el, 'captions-lang');
    if (lang !== null && !LANGUAGE_TAG_PATTERN.test(lang)) {
      ctx.report('VIDEO_CAPTIONS_LANG_INVALID', { id, value: lang });
    }
    if (src !== null && kit.urlAttr(el, 'captions') === null) {
      ctx.report('VIDEO_CAPTIONS_MISSING', { id }, { severity: 'warning' });
    }
  }
}

/** Ungraded and without slots. The view keeps what the source says, a provider video by its id only. */
export const videoDefinition: ComponentDefinition = {
  manifest: videoManifest,
  messages: videoMessages,
  validate,
  slots: () => [],
  toView(el, ctx) {
    const view = kit.publicView(el, videoManifest, ctx);
    const attrs = Object.entries(view.attrs).flatMap(([name, value]): [string, string][] => {
      if (!isProvider(name)) return [[name, value]];
      // A blank provider attribute next to a file says nothing: it goes.
      const id = videoId(name, value);
      return id === null ? [] : [[name, id]];
    });
    return element(view.tag, Object.fromEntries(attrs), view.children);
  },
};
