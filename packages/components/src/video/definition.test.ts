import { compareCatalogs } from '@astrolabe/core';
import { createEngine, leakProbe } from '@astrolabe/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SECRET, conformanceEngine } from '../testing/fixtures.js';
import { type Provider, videoDefinition, videoId } from './definition.js';
import { videoManifest } from './manifest.js';
import { videoMessages } from './messages.js';

const engine = conformanceEngine();
const SEED = Number(process.env.FC_SEED ?? 20261030);
const FILE = 'https://media.example.org/ramp.webm';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const video = (attributes: string) => `<astl-video id="v1" label="A ball rolls" ${attributes}></astl-video>`;
const found = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => ({ code: i.code, severity: i.severity, params: i.params }));
const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);

async function view(body: string): Promise<string> {
  const result = await engine.compile(doc(body));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('video links', () => {
  const ID = 'dQw4w9WgXcQ';
  it.each([
    ID,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=42s&list=PL0123`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?t=42`,
    `https://youtu.be/${ID}?si=AbCdEf123456`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}?start=10`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://www.youtube.com/v/${ID}`,
    `http://youtube.com/watch?v=${ID}`,
    `youtube.com/watch?v=${ID}`,
    `youtu.be/${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('keeps the YouTube id of %s', (value) => {
    expect(videoId('youtube', value)).toBe(ID);
  });

  it.each([
    '76979871',
    'https://vimeo.com/76979871',
    'https://vimeo.com/76979871/a1b2c3d4e5',
    'https://www.vimeo.com/76979871',
    'https://vimeo.com/channels/staffpicks/76979871',
    'https://vimeo.com/groups/nature/videos/76979871',
    'https://vimeo.com/showcase/1234/video/76979871',
    'https://player.vimeo.com/video/76979871?h=a1b2c3&badge=0',
    'vimeo.com/76979871',
  ])('keeps the Vimeo id of %s', (value) => {
    expect(videoId('vimeo', value)).toBe('76979871');
  });

  it.each([
    ['youtube', `https://www.example.org/watch?v=${ID}`],
    ['youtube', `https://youtube.com.example.org/watch?v=${ID}`],
    ['youtube', 'https://vimeo.com/76979871'],
    ['youtube', 'https://www.youtube.com/@a-channel'],
    ['youtube', 'https://www.youtube.com/watch?v=short'],
    ['youtube', `https://www.youtube.com/watch?list=${ID}`],
    ['youtube', `ftp://youtube.com/watch?v=${ID}`],
    ['youtube', 'javascript:alert(1)'],
    ['youtube', 'dQw4w9WgXc'],
    ['youtube', ''],
    ['vimeo', `https://youtu.be/${ID}`],
    ['vimeo', 'https://vimeo.com/user1234'],
    ['vimeo', 'https://vimeo.com/event/12345'],
    ['vimeo', 'https://notvimeo.com/76979871'],
    ['vimeo', '76979871a'],
  ] as const)('refuses %s %s', (provider, value) => {
    expect(videoId(provider, value)).toBeNull();
  });

  it('finds the id in any link form with any start time and tracking parameters, and nothing on other sites', () => {
    const youtubeId = fc.stringMatching(/^[\w-]{11}$/);
    const query = fc.stringMatching(/^(?:[a-z]{1,4}=[\w-]{0,8}&){0,3}$/);
    const youtube = fc.tuple(
      youtubeId,
      fc.constantFrom(
        (id: string, q: string) => `https://youtu.be/${id}?${q}`,
        (id: string, q: string) => `https://www.youtube.com/watch?${q}v=${id}`,
        (id: string, q: string) => `https://www.youtube.com/shorts/${id}?${q}`,
        (id: string, q: string) => `www.youtube.com/live/${id}?${q}`,
        (id: string, q: string) => `https://www.youtube-nocookie.com/embed/${id}?${q}`,
      ),
      query,
    );
    fc.assert(
      fc.property(youtube, ([id, link, q]) => {
        expect(videoId('youtube', link(id, q))).toBe(id);
        expect(videoId('vimeo', link(id, q))).toBeNull();
      }),
      { seed: SEED, numRuns: 300 },
    );
    const vimeo = fc.tuple(
      fc.stringMatching(/^[1-9]\d{0,11}$/),
      fc.constantFrom(
        (id: string) => `https://vimeo.com/${id}`,
        (id: string) => `https://player.vimeo.com/video/${id}?dnt=1`,
        (id: string) => `https://vimeo.com/channels/staffpicks/${id}`,
      ),
    );
    fc.assert(
      fc.property(vimeo, ([id, link]) => {
        expect(videoId('vimeo', link(id))).toBe(id);
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('never throws, and gives an id of the provider grammar or nothing, whatever it is given', () => {
    const grammar: Readonly<Record<Provider, RegExp>> = { youtube: /^[\w-]{11}$/, vimeo: /^\d{1,12}$/ };
    fc.assert(
      fc.property(
        fc.constantFrom<Provider>('youtube', 'vimeo'),
        fc.oneof(fc.string(), fc.webUrl({ withQueryParameters: true, withFragments: true })),
        (provider, value) => {
          const id = videoId(provider, value);
          expect(id === null || grammar[provider].test(id)).toBe(true);
        },
      ),
      { seed: SEED, numRuns: 500 },
    );
  });
});

describe('video validation', () => {
  it('takes a file with its poster and captions, or one YouTube or Vimeo video', () => {
    expect(
      codes(video(`src="${FILE}" poster="${FILE}.png" captions="${FILE}.vtt" captions-lang="pl"`)),
    ).toEqual([]);
    expect(codes(video('youtube="https://youtu.be/dQw4w9WgXcQ?t=42"'))).toEqual([]);
    expect(codes(video('vimeo="76979871"'))).toEqual([]);
    // An upload's address may have no extension; an mp4 is a file too, whatever the case of its extension.
    expect(
      codes(video('src="https://media.example.org/uploads/7f3a9c" captions="https://media.example.org/c"')),
    ).toEqual([]);
    expect(
      codes(video('src="https://media.example.org/A.MP4?v=2" captions="https://media.example.org/a.vtt"')),
    ).toEqual([]);
  });

  it('needs a title that says something', () => {
    expect(codes('<astl-video id="v1" youtube="dQw4w9WgXcQ"></astl-video>')).toEqual([
      'ATTRIBUTE_REQUIRED error',
    ]);
    expect(found('<astl-video id="v1" label=" " youtube="dQw4w9WgXcQ"></astl-video>')).toEqual([
      { code: 'VIDEO_LABEL_MISSING', severity: 'error', params: { id: 'v1' } },
    ]);
  });

  it('needs a video: a file, or a YouTube or Vimeo one (a poster or captions alone are none)', () => {
    for (const attributes of ['', `poster="${FILE}.png"`, 'youtube=" "', `src="/relative/ramp.webm"`]) {
      expect(
        found(video(attributes)).filter((i) => i.code !== 'URL_BLOCKED'),
        attributes,
      ).toEqual([{ code: 'VIDEO_SOURCE_MISSING', severity: 'error', params: { id: 'v1' } }]);
    }
    // The default URL policy removes a relative address first, with a warning.
    expect(codes(video('src="/relative/ramp.webm"'))).toEqual([
      'URL_BLOCKED warning',
      'VIDEO_SOURCE_MISSING error',
    ]);
  });

  it('refuses a file and a provider video together, or two providers, naming the first two', () => {
    for (const [attributes, first, second] of [
      [`src="${FILE}" youtube="dQw4w9WgXcQ"`, 'src', 'youtube'],
      [`captions="${FILE}.vtt" vimeo="76979871"`, 'captions', 'vimeo'],
      [`poster="${FILE}.png" captions="${FILE}.vtt" youtube="dQw4w9WgXcQ"`, 'poster', 'youtube'],
      ['youtube="dQw4w9WgXcQ" vimeo="76979871"', 'youtube', 'vimeo'],
    ] as const) {
      expect(found(video(attributes)), attributes).toEqual([
        { code: 'VIDEO_SOURCE_BOTH', severity: 'error', params: { id: 'v1', first, second } },
      ]);
    }
  });

  it('refuses a file that is no mp4 or webm, and a provider page given as a file', () => {
    for (const src of ['https://media.example.org/ramp.mov', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ']) {
      expect(found(video(`src="${src}" captions="${FILE}.vtt"`)), src).toEqual([
        { code: 'VIDEO_FILE_TYPE', severity: 'error', params: { id: 'v1', url: src } },
      ]);
    }
  });

  it('refuses a link to another site, and one to the other provider, with what was given', () => {
    for (const [provider, value] of [
      ['youtube', 'https://www.example.org/watch?v=dQw4w9WgXcQ'],
      ['youtube', 'https://vimeo.com/76979871'],
      ['vimeo', 'https://youtu.be/dQw4w9WgXcQ'],
    ] as const) {
      expect(found(video(`${provider}="${value}"`))).toEqual([
        { code: 'VIDEO_LINK_INVALID', severity: 'error', params: { id: 'v1', provider, value } },
      ]);
    }
  });

  it('checks the language of the captions, and warns about a file without captions', () => {
    expect(found(video(`src="${FILE}" captions="${FILE}.vtt" captions-lang="English"`))).toEqual([
      { code: 'VIDEO_CAPTIONS_LANG_INVALID', severity: 'error', params: { id: 'v1', value: 'English' } },
    ]);
    expect(codes(video(`src="${FILE}" captions="${FILE}.vtt" captions-lang="en-GB"`))).toEqual([]);
    expect(found(video(`src="${FILE}"`))).toEqual([
      { code: 'VIDEO_CAPTIONS_MISSING', severity: 'warning', params: { id: 'v1' } },
    ]);
  });

  it('asks the URL policy about the file, its poster and its captions, by tag and attribute', () => {
    const asked: string[] = [];
    const strict = createEngine({
      components: [videoDefinition],
      secret: CONFORMANCE_SECRET,
      urlPolicy: (url, { tag, attribute }) => {
        asked.push(`${tag} ${attribute}`);
        return url.startsWith('https://media.example.org/');
      },
    });
    const source = doc(
      video(
        `src="${FILE}" poster="https://elsewhere.example/p.png" captions="https://media.example.org/c.vtt"`,
      ),
    );
    expect(strict.validate(source).issues.map((i) => i.code)).toEqual(['URL_BLOCKED']);
    expect(asked).toEqual(['astl-video src', 'astl-video poster', 'astl-video captions']);
  });
});

describe('video compile', () => {
  it('keeps only the id of a pasted YouTube link: no start time, no tracking', async () => {
    const shown = await view(video('youtube="https://youtu.be/dQw4w9WgXcQ?t=42&amp;si=AbCdEf123456"'));
    expect(shown).toMatch(
      /<astl-video id="k[a-z2-7]{16}" v="1" label="A ball rolls" youtube="dQw4w9WgXcQ"><\/astl-video>/,
    );
    expect(shown).not.toContain('youtu.be');
    expect(shown).not.toContain('AbCdEf123456');
  });

  it('keeps a Vimeo video by its id, and a file with what the source says, a blank provider gone', async () => {
    expect(await view(video('vimeo="https://player.vimeo.com/video/76979871?h=a1b2c3"'))).toContain(
      'label="A ball rolls" vimeo="76979871"></astl-video>',
    );
    const file = await view(video(`src="${FILE}" captions="${FILE}.vtt" captions-lang="pl" youtube=""`));
    expect(file).toContain(
      `label="A ball rolls" src="${FILE}" captions="${FILE}.vtt" captions-lang="pl"></astl-video>`,
    );
  });

  it('to no slots and no groups, worth nothing, leaking nothing', async () => {
    const source = doc(video('youtube="dQw4w9WgXcQ"'));
    const result = await engine.compile(source);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect([result.key.slots, result.key.groups]).toEqual([{}, []]);
    expect(result.metadata).toMatchObject({ slots: 0, maxScore: 0, elements: { 'astl-video': 1 } });
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });
});

describe('video messages', () => {
  const [en, pl] = videoMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of videoManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale, naming what clashes and which provider', () => {
    const issue = (body: string) => {
      const [first] = engine.validate(doc(body)).issues;
      if (first === undefined) throw new Error('no issue');
      return first;
    };
    const both = issue(video(`src="${FILE}" vimeo="76979871"`));
    expect(engine.describe(both, 'en')).toBe(
      'Video v1: the file and the Vimeo video cannot go together. A video is a file (with its poster and captions) or one YouTube or Vimeo video.',
    );
    expect(engine.describe(both, 'pl')).toBe(
      'Film v1: plik i film z Vimeo nie mogą być razem. Film to plik (z obrazem zastępczym i napisami) albo jeden film z YouTube lub Vimeo.',
    );
    const link = issue(video('vimeo="https://youtu.be/dQw4w9WgXcQ"'));
    expect(engine.describe(link, 'en')).toBe(
      'Video v1: “https://youtu.be/dQw4w9WgXcQ” is neither a Vimeo link nor a video id. Paste the link of a video on Vimeo.',
    );
    expect(engine.describe(link, 'pl')).toBe(
      'Film v1: „https://youtu.be/dQw4w9WgXcQ” nie jest linkiem do Vimeo ani identyfikatorem filmu. Wklej link do filmu z Vimeo.',
    );
  });
});
