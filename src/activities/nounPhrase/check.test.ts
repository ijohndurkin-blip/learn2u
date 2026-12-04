import { describe, expect, it } from 'vitest';
import {
  allFound,
  bankTilesFor,
  buildSpotRound,
  expandedPhrase,
  fillLine,
  fitsPicture,
  isPhraseComplete,
  plainPhrase,
  shuffle,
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
  phrase: ['fluffy', 'orange'],
  hint: '',
  hints: { specific: '', focus: ['fur'], easier: '', together: '' },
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

  it('a Spot it round has 4 items alternating the two kinds', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ ...fox, id }));
    const round = buildSpotRound(items, 4, seeded());
    expect(round).toHaveLength(4);
    expect(round.map((t) => t.kind)).toEqual(['whichMore', 'find', 'whichMore', 'find']);
    const which = round[0];
    if (which.kind !== 'whichMore') throw new Error();
    expect(which.options.filter((o) => o.tellsMore)).toHaveLength(1);
  });

  it('find is complete only when every describing word is found', () => {
    const task = buildSpotRound([fox, { ...fox, id: 'b' }], 2, seeded())[1] as FindTask;
    expect(task.words.map((w) => w.text)).toEqual(['the', 'fluffy', 'orange', 'fox']);
    expect(allFound(task, new Set([1]))).toBe(false);
    expect(allFound(task, new Set([1, 2]))).toBe(true);
  });

  it('bank tiles mix fitting and non-fitting words, at most 5', () => {
    const tiles = bankTilesFor(fox, seeded());
    expect(tiles).toHaveLength(5);
    expect(tiles.filter((t) => fox.fits.includes(t))).toHaveLength(2);
  });

  it('phrase is complete when both slots are filled', () => {
    expect(isPhraseComplete({ adj1: 'fluffy', adj2: null })).toBe(false);
    expect(isPhraseComplete({ adj1: 'fluffy', adj2: 'orange' })).toBe(true);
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
