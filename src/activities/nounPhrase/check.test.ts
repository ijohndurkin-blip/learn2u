import { describe, expect, it } from 'vitest';
import {
  allFound,
  bankTilesFor,
  buildSpotTask,
  expandedPhrase,
  fillLine,
  fitsPicture,
  isPhraseComplete,
  pickRound,
  plainPhrase,
  shuffle,
  slotIdsFor,
  type FindTask,
} from './check';
import { loadContent } from '../../data/load';
import { validateContent } from '../../data/validate';
import type { Content, NounPhraseItem } from '../../data/types';

const fox: NounPhraseItem = {
  id: 'fox',
  picture: 'fox.svg',
  alt: '',
  determiner: 'the',
  noun: 'fox',
  sizeComparison: false,
  fits: ['fluffy', 'orange'],
  notFits: ['blue', 'spotty', 'smooth'],
  notFitsHard: ['smooth', 'spotty', 'grey', 'purple', 'pink'],
  phrase: ['fluffy', 'orange'],
  hint: '',
  hints: { specific: '', focus: ['fur'] },
  hard: { hint: '', specific: '' },
  reaction: 'hop',
  audio: null,
};
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('noun phrase checks', () => {
  it('accepts only words that match the picture', () => {
    expect(fitsPicture(fox, 'orange')).toBe(true);
    expect(fitsPicture(fox, 'blue')).toBe(false);
  });

  it('builds plain and expanded phrases', () => {
    expect(plainPhrase(fox)).toBe('the fox');
    expect(expandedPhrase(fox)).toBe('the fluffy orange fox');
    expect(expandedPhrase(fox, ['orange', 'fluffy'])).toBe('the orange fluffy fox');
  });

  it('fills placeholders in mascot lines', () => {
    expect(fillLine('Which one tells us more about the {noun}?', { noun: 'fox' })).toBe(
      'Which one tells us more about the fox?',
    );
  });

  it('shuffle keeps every element', () => {
    expect(shuffle([1, 2, 3, 4], seeded()).sort()).toEqual([1, 2, 3, 4]);
  });

  it('builds a "which tells us more" task with one phrase that tells more', () => {
    const task = buildSpotTask(fox, 'whichMore', seeded());
    if (task.kind !== 'whichMore') throw new Error();
    expect(task.options.map((o) => o.text).sort()).toEqual(['the fluffy orange fox', 'the fox']);
    expect(task.options.filter((o) => o.tellsMore)).toHaveLength(1);
    expect(task.options.find((o) => o.tellsMore)?.text).toBe('the fluffy orange fox');
  });

  it('find is complete only when every describing word is found', () => {
    const task = buildSpotTask(fox, 'find') as FindTask;
    expect(task.words.map((w) => w.text)).toEqual(['the', 'fluffy', 'orange', 'fox']);
    expect(allFound(task, new Set([1]))).toBe(false);
    expect(allFound(task, new Set([1, 2]))).toBe(true);
  });

  it('a round is 6 different pictures from the 8', () => {
    const items = loadContent().wordbanks['noun-phrase'].items;
    expect(items).toHaveLength(8);
    const round = pickRound(items, loadContent().adaptation.roundSize, seeded());
    expect(round).toHaveLength(6);
    expect(new Set(round.map((i) => i.id)).size).toBe(6);
    expect(pickRound(items.slice(0, 3), 6)).toHaveLength(3);
  });

  it('has one or two spaces', () => {
    expect(slotIdsFor(1)).toEqual(['adj1']);
    expect(slotIdsFor(2)).toEqual(['adj1', 'adj2']);
  });

  it('phrase is complete when every space is filled', () => {
    expect(isPhraseComplete({ adj1: 'fluffy', adj2: null })).toBe(false);
    expect(isPhraseComplete({ adj1: 'fluffy', adj2: 'orange' })).toBe(true);
    expect(isPhraseComplete({ adj1: 'fluffy', adj2: null }, slotIdsFor(1))).toBe(true);
    expect(isPhraseComplete({ adj1: null, adj2: null }, slotIdsFor(1))).toBe(false);
  });
});

describe('bank tiles at each level', () => {
  const { levels } = loadContent();
  const items = loadContent().wordbanks['noun-phrase'].items;
  const bankAt = (level: number, item: NounPhraseItem) => bankTilesFor(item, levels[level - 1].bank!, seeded());

  it('one space: 2 fitting words and 2 wrong ones (4 tiles)', () => {
    const tiles = bankAt(3, fox);
    expect(tiles).toHaveLength(4);
    expect(tiles.filter((t) => fox.fits.includes(t))).toHaveLength(2);
  });

  it('two spaces: up to 3 fitting words, topped up to 5 with wrong ones', () => {
    const tiles = bankAt(4, fox);
    expect(tiles).toHaveLength(5);
    expect(tiles.filter((t) => fox.fits.includes(t))).toHaveLength(2);
    expect(bankAt(4, items.find((i) => i.id === 'hedgehog')!)).toHaveLength(5);
  });

  it('closest choices: every fitting word plus the closer wrong ones, 6 to 8 tiles, for every picture', () => {
    for (const item of items) {
      const tiles = bankAt(5, item);
      expect(tiles.length, item.id).toBeGreaterThanOrEqual(6);
      expect(tiles.length, item.id).toBeLessThanOrEqual(8);
      for (const w of item.fits) expect(tiles, item.id).toContain(w);
      for (const w of item.notFitsHard) expect(tiles, item.id).toContain(w);
      expect(tiles.some((t) => item.fits.includes(t))).toBe(true);
    }
  });

  it('the item phrase words are always in the bank, even when only some fitting words are used', () => {
    const hedgehog = items.find((i) => i.id === 'hedgehog')!;
    for (const level of [3, 4]) for (const w of hedgehog.phrase) expect(bankAt(level, hedgehog)).toContain(w);
  });

  it('every wrong word in every bank is something the picture does not fit', () => {
    for (const item of items) for (const level of [3, 4, 5]) for (const t of bankAt(level, item)) {
      expect(item.fits.includes(t) || item.notFits.includes(t) || item.notFitsHard.includes(t), `${item.id}: ${t}`).toBe(true);
    }
  });
});

describe('content validation', () => {
  it('the shipped content has no problems', () => {
    expect(() => loadContent()).not.toThrow();
  });

  it('rejects size words when the picture has no size comparison', () => {
    const c: Content = loadContent();
    const bad: Content = {
      ...c,
      wordbanks: { 'noun-phrase': { items: [{ ...fox, notFits: ['big', 'blue'] }] } },
    };
    expect(validateContent(bad).join(' ')).toMatch(/size word "big"/);
  });

  it('rejects tags to objectives that do not exist', () => {
    const c: Content = loadContent();
    const bad: Content = { ...c, activities: [{ ...c.activities[0], objectiveIds: ['NOPE'] }] };
    expect(validateContent(bad).join(' ')).toMatch(/unknown objective NOPE/);
  });
});
