import { checkCatalog, compareCatalogs, icuFormatter, type MessageCatalog, ProblemCode } from '@astl/core';
import { describe, expect, it } from 'vitest';
import boardEn from './messages/board/en.json' with { type: 'json' };
import boardPl from './messages/board/pl.json' with { type: 'json' };
import clockEn from './messages/clock/en.json' with { type: 'json' };
import clockPl from './messages/clock/pl.json' with { type: 'json' };
import contentsEn from './messages/contents/en.json' with { type: 'json' };
import contentsPl from './messages/contents/pl.json' with { type: 'json' };
import controlsEn from './messages/controls/en.json' with { type: 'json' };
import controlsPl from './messages/controls/pl.json' with { type: 'json' };
import en from './messages/en.json' with { type: 'json' };
import figuresEn from './messages/figures/en.json' with { type: 'json' };
import figuresPl from './messages/figures/pl.json' with { type: 'json' };
import graphsEn from './messages/graphs/en.json' with { type: 'json' };
import graphsPl from './messages/graphs/pl.json' with { type: 'json' };
import helpEn from './messages/help/en.json' with { type: 'json' };
import helpPl from './messages/help/pl.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import referenceEn from './messages/reference/en.json' with { type: 'json' };
import referencePl from './messages/reference/pl.json' with { type: 'json' };
import rubricEn from './messages/rubric/en.json' with { type: 'json' };
import rubricPl from './messages/rubric/pl.json' with { type: 'json' };
import savedEn from './messages/saved/en.json' with { type: 'json' };
import savedPl from './messages/saved/pl.json' with { type: 'json' };
import scratchpadEn from './messages/scratchpad/en.json' with { type: 'json' };
import scratchpadPl from './messages/scratchpad/pl.json' with { type: 'json' };
import stepsEn from './messages/steps/en.json' with { type: 'json' };
import stepsPl from './messages/steps/pl.json' with { type: 'json' };
import pointsEn from './messages/teacher-points/en.json' with { type: 'json' };
import pointsPl from './messages/teacher-points/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from './messages.js';

const catalog = (locale: string) => playerMessages.find((c) => c.locale === locale) as MessageCatalog;

describe('astl.player catalogs', () => {
  it('has a complete Polish translation with every plural category', () => {
    expect(checkCatalog(catalog('en'))).toEqual([]);
    expect(compareCatalogs(catalog('en'), catalog('pl'))).toEqual([]);
    expect(playerMessages.every((c) => c.namespace === PLAYER_NAMESPACE)).toBe(true);
    // The help module's strings, loaded with views that offer help.
    const help = (locale: string, messages: Record<string, string>) => ({
      namespace: PLAYER_NAMESPACE,
      locale,
      messages,
    });
    expect(checkCatalog(help('en', helpEn))).toEqual([]);
    expect(compareCatalogs(help('en', helpEn), help('pl', helpPl))).toEqual([]);
    expect(Object.keys(helpEn).filter((key) => key in en)).toEqual([]);
    // The table of contents' strings, loaded with players that show it.
    expect(checkCatalog(help('en', contentsEn))).toEqual([]);
    expect(compareCatalogs(help('en', contentsEn), help('pl', contentsPl))).toEqual([]);
    expect(Object.keys(contentsEn).filter((key) => key in en || key in helpEn)).toEqual([]);
    // The reference sheets' strings, loaded with views that have any, beside the contents' strings.
    expect(checkCatalog(help('en', referenceEn))).toEqual([]);
    expect(compareCatalogs(help('en', referenceEn), help('pl', referencePl))).toEqual([]);
    expect(Object.keys(referenceEn).filter((key) => key in en || key in helpEn || key in contentsEn)).toEqual(
      [],
    );
    // The board's strings, loaded with the first element that shows one: asked of its element first, whose fallback is
    // the player's own strings.
    expect(checkCatalog(help('en', boardEn))).toEqual([]);
    expect(compareCatalogs(help('en', boardEn), help('pl', boardPl))).toEqual([]);
    expect(Object.keys(boardEn).filter((key) => key in en)).toEqual([]);
    // The strings of the controls a board shares with other work in a frame.
    expect(checkCatalog(help('en', controlsEn))).toEqual([]);
    expect(compareCatalogs(help('en', controlsEn), help('pl', controlsPl))).toEqual([]);
    expect(Object.keys(controlsEn).filter((key) => key in en || key in boardEn)).toEqual([]);
    // The strings of axes and graphs, loaded with the first of them on a board.
    expect(checkCatalog(help('en', graphsEn))).toEqual([]);
    expect(compareCatalogs(help('en', graphsEn), help('pl', graphsPl))).toEqual([]);
    expect(Object.keys(graphsEn).filter((key) => key in en || key in boardEn)).toEqual([]);
    // The strings of figures, loaded with the first of them or with their palette.
    expect(checkCatalog(help('en', figuresEn))).toEqual([]);
    expect(compareCatalogs(help('en', figuresEn), help('pl', figuresPl))).toEqual([]);
    expect(Object.keys(figuresEn).filter((key) => key in en || key in boardEn || key in graphsEn)).toEqual(
      [],
    );
    // The scratchpad's strings, loaded with the attribute: its board looks for its own among them.
    expect(checkCatalog(help('en', scratchpadEn))).toEqual([]);
    expect(compareCatalogs(help('en', scratchpadEn), help('pl', scratchpadPl))).toEqual([]);
    expect(Object.keys(scratchpadEn).filter((key) => key in en || key in boardEn)).toEqual([]);
    // The strings of a teacher's points, loaded with the first result that has some.
    expect(checkCatalog(help('en', pointsEn))).toEqual([]);
    expect(compareCatalogs(help('en', pointsEn), help('pl', pointsPl))).toEqual([]);
    expect(Object.keys(pointsEn).filter((key) => key in en)).toEqual([]);
    // The strings of steps, loaded with views that have any.
    expect(checkCatalog(help('en', stepsEn))).toEqual([]);
    expect(compareCatalogs(help('en', stepsEn), help('pl', stepsPl))).toEqual([]);
    expect(Object.keys(stepsEn).filter((key) => key in en)).toEqual([]);
    // The strings of rubrics, loaded with views whose open answers have any.
    expect(checkCatalog(help('en', rubricEn))).toEqual([]);
    expect(compareCatalogs(help('en', rubricEn), help('pl', rubricPl))).toEqual([]);
    expect(Object.keys(rubricEn).filter((key) => key in en || key in helpEn)).toEqual([]);
    // The strings of the clock, loaded with tests that have a deadline.
    expect(checkCatalog(help('en', clockEn))).toEqual([]);
    expect(compareCatalogs(help('en', clockEn), help('pl', clockPl))).toEqual([]);
    expect(Object.keys(clockEn).filter((key) => key in en)).toEqual([]);
    // The strings of the line about work brought back, loaded with `persist`.
    expect(checkCatalog(help('en', savedEn))).toEqual([]);
    expect(compareCatalogs(help('en', savedEn), help('pl', savedPl))).toEqual([]);
    expect(Object.keys(savedEn).filter((key) => key in en)).toEqual([]);
  });

  it('uses kind verdict words and no em dashes', () => {
    expect(pl['verdict.correct']).toBe('Dobrze');
    expect(pl['verdict.partial']).toBe('Częściowo dobrze');
    expect(pl['verdict.incorrect']).toBe('Jeszcze nie');
    expect(pl['verdict.empty']).toBe('Brak odpowiedzi');
    const catalogs = [
      en,
      helpEn,
      contentsEn,
      referenceEn,
      boardEn,
      controlsEn,
      figuresEn,
      graphsEn,
      scratchpadEn,
      clockEn,
      savedEn,
      rubricEn,
      pl,
      helpPl,
      contentsPl,
      referencePl,
      boardPl,
      controlsPl,
      figuresPl,
      graphsPl,
      scratchpadPl,
      clockPl,
      savedPl,
      rubricPl,
    ];
    for (const messages of catalogs) {
      for (const text of Object.values(messages)) {
        expect(text).not.toContain(String.fromCharCode(0x2014));
        expect(text).not.toMatch(/\bBłąd\b/);
      }
    }
  });

  it('has a message for every protocol problem code, those of hints with the help module', () => {
    for (const code of Object.values(ProblemCode)) {
      expect([...Object.keys(en), ...Object.keys(helpEn)]).toContain(`error.${code}`);
      expect([...Object.keys(pl), ...Object.keys(helpPl)]).toContain(`error.${code}`);
    }
  });

  it('uses Polish plurals one, few, many', () => {
    const empty = (count: number) => icuFormatter.format(pl['confirm.empty'], { count }, 'pl');
    expect(empty(1)).toBe('Masz 1 pustą odpowiedź. Oddać mimo to?');
    expect(empty(3)).toBe('Masz 3 puste odpowiedzi. Oddać mimo to?');
    expect(empty(5)).toBe('Masz 5 pustych odpowiedzi. Oddać mimo to?');
    expect(empty(22)).toBe('Masz 22 puste odpowiedzi. Oddać mimo to?');
    const score = (max: number) => icuFormatter.format(pl['result.score'], { score: 1, max }, 'pl');
    expect([score(1), score(2), score(5), score(1.5)]).toEqual([
      '1 z 1 punktu',
      '1 z 2 punktów',
      '1 z 5 punktów',
      '1 z 1,5 punktu',
    ]);
    const checks = (count: number) => icuFormatter.format(pl['checks.left'], { count }, 'pl');
    expect([0, 1, 2, 5].map(checks)).toEqual([
      'Nie masz już sprawdzeń',
      'Zostało 1 sprawdzenie',
      'Zostały 2 sprawdzenia',
      'Zostało 5 sprawdzeń',
    ]);
  });
});
