/**
 * Pictures in views: what the player keeps of `img`, `figure` and `figcaption`, what it adds (lazy loading,
 * asynchronous decoding), the URL policy it cleans with (the engine's, set with `definePlayer({ urlPolicy })`) and
 * the layout of a wide picture in a narrow player.
 */
import { isSafeUrl, PRACTICE_POLICY, type UrlPolicy } from '@astrolabe/core';
import { type AstlPlayer, definePlayer } from '@astrolabe/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const PAGE = id('page');
const GAP = id('gap');
const CHOICE = id('choice');
const OPTION_A = id('opta');
const OPTION_B = id('optb');
const SRC = 'https://assets.example.org/mole.png';

const doc = (body: string) =>
  `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${PAGE}">${body}</astl-page></astl-doc>`;

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
  document.body.replaceChildren();
});

async function mount(view: string, width?: string): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', 'light');
  if (width !== undefined) player.style.inlineSize = width;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const names = (el: Element | null | undefined) => [...(el?.attributes ?? [])].map((a) => a.name).sort();

describe('pictures in a view', () => {
  it('keep src, alt, width and height; the player adds lazy loading and async decoding, never the author', async () => {
    const flag = window as unknown as { pictures: number };
    flag.pictures = 0;
    const run = 'window.pictures++';
    const player = await mount(
      doc(
        `<p>A <img src="${SRC}" alt="A mole" width="120" height="80" loading="eager" decoding="sync" ` +
          `onerror="${run}" onload="${run}" srcset="x.png 2x" class="c" style="border:9px solid" title="t"> digs ` +
          `<astl-gap id="${GAP}" v="1"></astl-gap>.</p>` +
          `<figure lang="en" class="f"><img src="${SRC}" alt=""><figcaption onclick="${run}">A <em>mole</em></figcaption>` +
          '<p>Not a caption</p></figure>' +
          `<astl-choice id="${CHOICE}" v="1"><astl-option id="${OPTION_A}"><img src="${SRC}" alt="Mole"> Mole` +
          `<figure><img src="${SRC}" alt="Fig"><figcaption>cap</figcaption></figure></astl-option>` +
          `<astl-option id="${OPTION_B}">Trout</astl-option></astl-choice>`,
      ),
    );
    const root = canvas(player);
    const inText = root.querySelector('p img');
    expect(names(inText)).toEqual(['alt', 'decoding', 'height', 'loading', 'referrerpolicy', 'src', 'width']);
    expect(['loading', 'decoding', 'referrerpolicy'].map((name) => inText?.getAttribute(name))).toEqual([
      'lazy',
      'async',
      'no-referrer',
    ]);
    const figure = root.querySelector('figure');
    expect(names(figure)).toEqual(['lang']);
    expect([...(figure?.children ?? [])].map((c) => c.localName)).toEqual(['img', 'figcaption']);
    expect(figure?.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(names(figure?.querySelector('figcaption'))).toEqual([]);
    expect(figure?.querySelector('figcaption')?.innerHTML).toBe('A <em>mole</em>');
    // A figure is a block: inside an option it is unwrapped, its picture and caption text stay inline.
    const option = root.querySelector(`astl-option[id="${OPTION_A}"]`);
    expect(option?.querySelector('figure, figcaption')).toBeNull();
    expect([...(option?.querySelectorAll('img') ?? [])].map((img) => img.alt)).toEqual(['Mole', 'Fig']);
    expect(option?.textContent).toContain('cap');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(flag.pictures).toBe(0);
  });

  it('removes a picture without alt or with an address the policy blocks, and sizes that are not positive integers', async () => {
    const player = await mount(
      doc(
        `<p><img src="javascript:alert(1)" alt="script"><img src="/relative.png" alt="relative">` +
          `<img src="data:image/png;base64,AAAA" alt="data"><img src="${SRC}"><img alt="no address">` +
          `<img src="${SRC}" alt="kept" width="12px" height="-1"><astl-gap id="${GAP}" v="1"></astl-gap></p>`,
      ),
    );
    const pictures = [...canvas(player).querySelectorAll('img')];
    expect(pictures.map((img) => img.alt)).toEqual(['kept']);
    expect(names(pictures[0])).toEqual(['alt', 'decoding', 'loading', 'referrerpolicy', 'src']);
  });

  it('keeps an inline component in a caption as in a paragraph; a block one is not kept there', async () => {
    const player = await mount(
      doc(
        `<figure><img src="${SRC}" alt="A mole"><figcaption>A mole digs a ` +
          `<astl-gap id="${GAP}" v="1" type="number" size="4" variant="resizable" answer="x"></astl-gap> m tunnel ` +
          `<astl-choice id="${CHOICE}" v="1"><astl-option id="${OPTION_A}">Mole</astl-option></astl-choice></figcaption>` +
          '</figure>',
      ),
    );
    const caption = canvas(player).querySelector('figcaption');
    const gap = caption?.querySelector('astl-gap');
    expect(names(gap)).toEqual(['id', 'size', 'type', 'v', 'variant']);
    expect(gap?.shadowRoot?.querySelector('input')).not.toBeNull();
    // A block component is unknown content in a caption: it shows the "unsupported" notice, with nothing inside.
    expect(caption?.querySelector('astl-choice')?.children).toHaveLength(0);
  });

  it('blocks every address under a policy that throws or answers anything but true, and still plays', async () => {
    for (const urlPolicy of [
      (url: string) => new URL(url).hostname === 'never.example',
      (async () => true) as unknown as UrlPolicy,
      () => {
        throw new Error('policy bug');
      },
    ]) {
      definePlayer({ elements: [], urlPolicy });
      const player = await mount(
        doc(
          `<p><img src="http://[" alt="broken"><img src="${SRC}" alt="mole"> <a href="${SRC}">a</a> ` +
            `<astl-gap id="${GAP}" v="1"></astl-gap></p>`,
        ),
      );
      expect(player.state, String(urlPolicy)).toBe('ready');
      expect(canvas(player).querySelectorAll('img')).toHaveLength(0);
      expect(canvas(player).querySelector('a')?.hasAttribute('href')).toBe(false);
      player.remove();
    }
  });

  it('cleans with the URL policy of definePlayer, the one the engine compiled with', async () => {
    const seen: string[] = [];
    const assets: UrlPolicy = (url, { tag, attribute }) => {
      seen.push(`${tag}@${attribute}`);
      return tag === 'img' && attribute === 'src' && url.startsWith('/assets/');
    };
    definePlayer({ elements: [], urlPolicy: assets });
    const player = await mount(
      doc(
        `<p><img src="/assets/mole.png" alt="A mole"> <a href="/assets/more.html">More</a> ` +
          `<img src="${SRC}" alt="elsewhere"><astl-gap id="${GAP}" v="1"></astl-gap></p>`,
      ),
    );
    const root = canvas(player);
    expect([...root.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      '/assets/mole.png',
    ]);
    expect(root.querySelector('a')?.hasAttribute('href')).toBe(false);
    expect(seen).toEqual(expect.arrayContaining(['img@src', 'a@href']));
    expect(() => definePlayer({ elements: [], urlPolicy: 'https:' as unknown as UrlPolicy })).toThrow(
      TypeError,
    );
  });

  it('fits a wide picture into a 320 px player without overflow, keeping its aspect ratio', async () => {
    const svg =
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><rect width="1200" height="600" fill="#888"/></svg>',
      );
    definePlayer({ elements: [], urlPolicy: (url) => url.startsWith('data:image/svg+xml,') });
    const player = await mount(
      doc(
        `<figure><img src="${svg}" alt="A grey band" width="1200" height="600"><figcaption>Wide</figcaption></figure>` +
          `<p><img src="${svg}" alt="Inline" width="1200" height="600"> <astl-gap id="${GAP}" v="1"></astl-gap></p>`,
      ),
      '320px',
    );
    const root = canvas(player);
    for (const img of root.querySelectorAll('img')) {
      const waited = new Promise((resolve) => setTimeout(resolve, 2000));
      await Promise.race([img.decode().catch(() => undefined), waited]);
      const box = img.getBoundingClientRect();
      expect(box.width).toBeGreaterThan(0);
      expect(box.width).toBeLessThanOrEqual(root.clientWidth);
      expect(Math.round((box.width / box.height) * 10) / 10).toBe(2);
    }
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  });
});
