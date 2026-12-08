/**
 * `<astl-image-drop>` in a real browser, for what the fixture matrix cannot see: the keyboard from a label (the
 * Gherkin scenario) and from a zone, dragging, tap and tap, sending a label back, a swap, the focus and the
 * announcements, and where the fields stand: on the picture where they fit, else in a list under it.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import {
  deepActiveElement,
  elementContext,
  expectNoSeriousViolations,
  installTokens,
} from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { centre, click, drag } from '../testing/pointer.js';
import { ImageDropElement, imageDropElement } from './element.js';

const models = (await fixtureModels()).filter((m) => m.name.startsWith('image-drop-'));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get('astl-image-drop')) customElements.define('astl-image-drop', ImageDropElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The fixture's view element in a `width` px canvas, attached like a player does; `announced` records the live region. */
async function mount(
  name: string,
  options: { locale?: string; width?: number; disabled?: boolean; hidden?: boolean } = {},
) {
  installTokens();
  const model = byName(name);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector('astl-image-drop') as Element,
    true,
  ) as ImageDropElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  element.attach(
    elementContext(
      [imageDropElement],
      'astl-image-drop',
      { locale: options.locale ?? 'pl', number: 0, seed: null },
      announced,
    ),
  );
  element.disabled = options.disabled ?? false;
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 640}px`;
  // A page not turned to yet: the element renders with no width.
  if (options.hidden === true) container.style.display = 'none';
  container.append(element);
  const start = document.createElement('button');
  document.body.append(start, container);
  await element.updateComplete;
  const root = element.shadowRoot as ShadowRoot;
  const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const labelId = (said: string) =>
    [...element.querySelectorAll('astl-image-drop-label')].find((l) => text(l) === said)?.id ?? '';
  const zoneId = (n: number) => element.querySelectorAll('astl-image-drop-zone')[n - 1]?.id ?? '';
  return {
    element,
    root,
    start,
    announced,
    labelId,
    zoneId,
    /** The label's button in the tray. */
    label: (said: string) =>
      root.querySelector<HTMLButtonElement>(
        `.tray button[data-label="${labelId(said)}"]`,
      ) as HTMLButtonElement,
    zone: (n: number) =>
      root.querySelector<HTMLButtonElement>(`button[data-zone="${zoneId(n)}"]`) as HTMLButtonElement,
    frame: (n: number) => root.querySelector<HTMLElement>(`.frame[data-zone="${zoneId(n)}"]`) as HTMLElement,
    settle: async () => {
      await element.updateComplete;
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

describe('Gherkin: [keyboard student] put a label on a zone', () => {
  it('When they press Space on the label "Wisła", move to zone 2 and press Enter, Then zone 2 holds "Wisła", and the move is announced', async () => {
    const m = await mount('image-drop-polish');
    m.label('Wisła').focus();
    await press(['Space']);
    await m.settle();
    expect(m.label('Wisła').getAttribute('aria-pressed')).toBe('true');
    expect(m.announced.at(-1)).toBe(
      'Podniesiono „Wisła”. Wybierz strefę strzałkami i naciśnij Enter albo naciśnij strefę.',
    );
    await press(['ArrowDown', 'ArrowDown']);
    await m.settle();
    expect(m.announced.at(-1)).toBe('Strefa 2: pusta');
    expect(m.zone(2).closest('.chip')?.hasAttribute('data-target')).toBe(true);
    await press(['Enter']);
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(2)]: m.labelId('Wisła') });
    expect(m.zone(2).getAttribute('aria-label')).toBe('Strefa 2: Wisła');
    expect(m.announced.at(-1)).toBe('Umieszczono „Wisła”: Strefa 2, wypełnione strefy: 1 z 3');
    // The label left the tray: the focus goes on to the label that took its place.
    expect(m.label('Wisła')).toBeNull();
    expect(deepActiveElement()?.getAttribute('data-label')).toBe(m.labelId('Odra'));
  });

  it('also takes Tab to the zone and Enter, and Escape cancels a pick', async () => {
    const m = await mount('image-drop-polish', { locale: 'en' });
    m.label('Tatry').focus();
    await press(['Space', 'Escape']);
    await m.settle();
    expect(m.announced.at(-1)).toBe('“Tatry” stays where it was.');
    m.label('Tatry').focus();
    await press(['Space']);
    m.zone(3).focus();
    await press(['Enter']);
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(3)]: m.labelId('Tatry') });
  });
});

describe('from a zone', () => {
  it("makes an empty zone wait for a label the arrow keys choose, and sends a filled zone's label back", async () => {
    const m = await mount('image-drop-polish', { locale: 'en' });
    m.zone(1).focus();
    await press(['Enter']);
    await m.settle();
    expect(m.zone(1).getAttribute('aria-pressed')).toBe('true');
    expect(m.announced.at(-1)).toBe(
      'Zone 1, Północ waits for a label: choose one with the arrow keys and press Enter.',
    );
    await press(['ArrowDown']);
    await m.settle();
    const first = m.root.querySelector<HTMLElement>('.tray [data-target][data-label]');
    expect(first).not.toBeNull();
    await press(['Enter']);
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(1)]: first?.dataset.label });
    expect(deepActiveElement()).toBe(m.zone(1));
    await press(['Enter']);
    await m.settle();
    expect(m.element.getAnswers()).toEqual({});
    expect(m.announced.at(-1)).toMatch(/went back to the labels$/);
  });
});

describe('pointer and touch', () => {
  it('drags a label onto a zone, on to another zone, and back to the tray', async () => {
    const m = await mount('image-drop-polish', { locale: 'en' });
    await drag(centre(m.label('Tatry')), centre(m.frame(3)));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(3)]: m.labelId('Tatry') });
    await drag(centre(m.zone(3)), centre(m.frame(1), 0, 10));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(1)]: m.labelId('Tatry') });
    const tray = m.root.querySelector('.tray') as HTMLElement;
    await drag(centre(m.zone(1)), centre(tray, 0, 20));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({});
  });

  it('taps a label and then a zone; a label put on a filled zone sends the old one back', async () => {
    const m = await mount('image-drop-polish', { locale: 'en' });
    await click(centre(m.label('Wisła')));
    await click(centre(m.frame(2), 0, -40));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(2)]: m.labelId('Wisła') });
    await click(centre(m.label('Odra')));
    await click(centre(m.zone(2)));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({ [m.zoneId(2)]: m.labelId('Odra') });
    expect(m.announced.at(-1)).toBe('Put “Odra” on Zone 2; “Wisła” went back to the labels');
    expect(m.label('Wisła')).not.toBeNull();
    // A tap on a filled zone sends its label back.
    await click(centre(m.zone(2)));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({});
  });

  it('moves nothing while locked', async () => {
    const m = await mount('image-drop-polish', { disabled: true });
    await drag(centre(m.label('Tatry')), centre(m.frame(3)));
    await click(centre(m.label('Wisła')));
    await click(centre(m.frame(2)));
    await m.settle();
    expect(m.element.getAnswers()).toEqual({});
    expect([...m.root.querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
  });
});

describe('placement', () => {
  type Mounted = Awaited<ReturnType<typeof mount>>;
  /** A field on the picture with the room above it for its badges, as the room check keeps it. */
  const box = (m: Mounted, n: number) => (m.zone(n).closest('.spot') as HTMLElement).getBoundingClientRect();
  const chip = (m: Mounted, n: number) => (m.zone(n).closest('.chip') as HTMLElement).getBoundingClientRect();
  const picture = (m: Mounted) => (m.root.querySelector('.picture') as HTMLElement).getBoundingClientRect();
  const zones = [1, 2, 3, 4, 5, 6, 7, 8];
  /** The answers with every planet's name on its zone, but Earth and Mars swapped. */
  const planets = (m: Mounted) =>
    Object.fromEntries(
      ['Merkury', 'Wenus', 'Mars', 'Ziemia', 'Jowisz', 'Saturn', 'Uran', 'Neptun'].map((said, i) => [
        m.zoneId(i + 1),
        m.labelId(said),
      ]),
    );
  /** Every field inside the picture and no two closer than the gap between them. */
  const expectApart = (m: Mounted) => {
    const area = picture(m);
    const boxes = zones.map((n) => box(m, n));
    for (const [i, a] of boxes.entries()) {
      expect(a.left).toBeGreaterThanOrEqual(area.left - 0.5);
      expect(a.right).toBeLessThanOrEqual(area.right + 0.5);
      expect(a.top).toBeGreaterThanOrEqual(area.top - 0.5);
      expect(a.bottom).toBeLessThanOrEqual(area.bottom + 0.5);
      for (const b of boxes.slice(i + 1)) {
        const apart =
          a.right + 4 <= b.left + 0.5 ||
          b.right + 4 <= a.left + 0.5 ||
          a.bottom + 4 <= b.top + 0.5 ||
          b.bottom + 4 <= a.top + 0.5;
        expect(apart).toBe(true);
      }
    }
  };

  it('stands the fields on the picture where they fit, each centred on its zone and inside the picture', async () => {
    const m = await mount('image-drop-planets', { width: 708 });
    await m.settle();
    expect(m.root.querySelector('.zones')).toBeNull();
    expect(m.root.querySelectorAll('.picture .zone')).toHaveLength(8);
    for (const n of zones) {
      const field = box(m, n);
      const frame = m.frame(n).getBoundingClientRect();
      // The move is in whole pixels: the centres meet within one.
      expect(Math.abs(field.x + field.width / 2 - (frame.x + frame.width / 2))).toBeLessThanOrEqual(1);
      expect(Math.abs(field.y + field.height / 2 - (frame.y + frame.height / 2))).toBeLessThanOrEqual(1);
    }
    expectApart(m);
    await expectNoSeriousViolations(m.element);
  });

  it('moves no field when labels are put, checked and taken back, and a check widens none', async () => {
    const m = await mount('image-drop-planets', { width: 708 });
    await m.settle();
    // On the picture: the tray above it gets lower as labels leave it.
    const centres = () => {
      const area = picture(m);
      return zones.map((n) => {
        const field = box(m, n);
        return [
          Math.round(field.x + field.width / 2 - area.x),
          Math.round(field.y + field.height / 2 - area.y),
        ];
      });
    };
    const empty = centres();
    m.element.setAnswers(planets(m));
    await m.settle();
    expect(centres()).toEqual(empty);
    expectApart(m);
    const widths = zones.map((n) => chip(m, n).width);
    m.element.feedback = {
      slots: Object.fromEntries(
        zones.map((n) => [m.zoneId(n), n === 3 || n === 4 ? 'incorrect' : 'correct']),
      ),
      group: 'partial',
    };
    await m.settle();
    expect(m.root.querySelectorAll('.picture .zone .astl-verdict')).toHaveLength(8);
    expect(zones.map((n) => chip(m, n).width)).toEqual(widths);
    expect(centres()).toEqual(empty);
    expectApart(m);
    await expectNoSeriousViolations(m.element);
    m.element.feedback = null;
    m.element.setAnswers(Object.fromEntries(zones.map((n) => [m.zoneId(n), ''])));
    await m.settle();
    expect(centres()).toEqual(empty);
    expect(m.root.querySelector('.zones')).toBeNull();
  });

  it('stands the fields in a numbered list under the picture where they cannot fit', async () => {
    // A phone's width: the picture is too low for two rows of fields. Each frame shows its zone's number, and the
    // buttons stand in a numbered list under the picture, where a label fits whole; drops on the frames still land.
    const narrow = await mount('image-drop-planets', { width: 282 });
    await narrow.settle();
    narrow.element.setAnswers({ [narrow.zoneId(1)]: narrow.labelId('Merkury') });
    await narrow.settle();
    const area = picture(narrow);
    expect(narrow.zone(1).closest('.zones')).not.toBeNull();
    expect(narrow.frame(1).querySelector('.number')?.textContent).toBe('1');
    expect(chip(narrow, 1).y).toBeGreaterThanOrEqual(area.bottom);
    expect(narrow.root.querySelectorAll('.picture .chip')).toHaveLength(0);
    // An empty zone in the list is a place to fill: past its number, as wide as an empty drop in running text (5em).
    const empty = narrow.zone(2).closest('.chip') as HTMLElement;
    const number = (narrow.zone(2).querySelector('.number') as HTMLElement).getBoundingClientRect();
    const em = Number.parseFloat(getComputedStyle(empty).fontSize);
    expect(empty.getBoundingClientRect().right - number.right).toBeGreaterThanOrEqual(5 * em);
    document.body.replaceChildren();
    // The card's full width, with zones too close for two rows of fields: the list too.
    const crowded = await mount('image-drop-crowded', { width: 708, locale: 'en' });
    await crowded.settle();
    expect(crowded.root.querySelectorAll('.zones .zone')).toHaveLength(8);
    expect(crowded.root.querySelectorAll('.picture .chip')).toHaveLength(0);
  });

  it('measures nothing in a source copy inside a player, which never renders', async () => {
    const errors: string[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.message);
    window.addEventListener('error', onError);
    const player = document.createElement('astl-player');
    const template = document.createElement('template');
    template.innerHTML = byName('image-drop-planets').view;
    player.append(document.importNode(template.content, true));
    document.body.append(player);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.removeEventListener('error', onError);
    expect(errors).toEqual([]);
    expect(player.querySelector('astl-image-drop')?.shadowRoot).toBeNull();
  });

  it('lays its fields out on a page shown from hidden, under an observer of its frame, with no ResizeObserver loop', async () => {
    // A new layout rendered inside its own observer's delivery changed its height and so its frame's, which another
    // observer follows (a player its host's width): skipped there and reported as a loop on every page turned to.
    const loops: string[] = [];
    const onError = (event: ErrorEvent) => {
      if (event.message.includes('ResizeObserver')) loops.push(event.message);
    };
    window.addEventListener('error', onError);
    const followed = new ResizeObserver(() => {});
    try {
      for (const [name, width] of [
        ['image-drop-planets', 282],
        ['image-drop-crowded', 708],
      ] as const) {
        const m = await mount(name, { width, hidden: true, locale: 'en' });
        const frame = m.element.parentElement as HTMLElement;
        followed.observe(frame);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        frame.style.removeProperty('display');
        // The fields stand in the list under the picture, where they cannot fit on it.
        await expect.poll(() => m.root.querySelectorAll('.zones .zone').length, { message: name }).toBe(8);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        expect(m.root.querySelectorAll('.picture .chip'), name).toHaveLength(0);
        followed.unobserve(frame);
        document.body.replaceChildren();
      }
    } finally {
      followed.disconnect();
      window.removeEventListener('error', onError);
    }
    expect(loops).toEqual([]);
  });

  it('keeps the labels put and the focus when a wider element moves the fields onto the picture', async () => {
    const m = await mount('image-drop-planets', { width: 282 });
    await m.settle();
    const answers = { [m.zoneId(1)]: m.labelId('Merkury'), [m.zoneId(3)]: m.labelId('Ziemia') };
    m.element.setAnswers(answers);
    await m.settle();
    expect(m.root.querySelector('.zones')).not.toBeNull();
    m.zone(3).focus();
    (m.element.parentElement as HTMLElement).style.inlineSize = '708px';
    await expect.poll(() => m.root.querySelector('.zones')).toBeNull();
    await m.settle();
    expect(m.element.getAnswers()).toEqual(answers);
    expect(deepActiveElement()).toBe(m.zone(3));
    expect(m.zone(3).closest('.picture')).not.toBeNull();
  });
});

describe('names and roles', () => {
  it('names the tray, groups the zones under the alt text, and names each zone by number, label and what it holds', async () => {
    const m = await mount('image-drop-pictures', { locale: 'en' });
    expect(page.getByRole('group', { name: 'Labels' }).element()).toBe(m.root.querySelector('.tray'));
    expect(
      page
        .getByRole('group', {
          name: 'A meadow with a pond on the left, a tall tree on the right and the open sky above',
        })
        .element(),
    ).toBe(m.root.querySelector('.picture'));
    m.element.setAnswers({ [m.zoneId(2)]: m.labelId('') });
    await m.settle();
    // The owl shows only a picture: its alt text names it.
    expect(m.zone(2).getAttribute('aria-label')).toBe('Zone 2: An owl, The tree');
    expect(m.zone(1).getAttribute('aria-label')).toBe('Zone 1, The water: empty');
    // Zone frames take palette slots by position.
    expect([...m.root.querySelectorAll('.frame')].map((f) => f.getAttribute('data-palette'))).toEqual([
      '1',
      '2',
    ]);
  });
});
