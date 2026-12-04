import { describe, expect, it } from 'vitest';
import { loadContent } from '../../data/load';
import type { HintLevel, NounPhraseItem } from '../../data/types';
import { buildSpotRound, type FindTask, type WhichMoreTask } from './check';
import {
  fadeAfterMiss,
  glowingTile,
  glowingWordIndex,
  hintLine,
  nextLevel,
  pictureFocus,
  spotFadedCount,
  spotOptionFaded,
  spotOptionGlowing,
  spotWordFaded,
} from './hints';

const content = loadContent();
const lines = content.theme.lines;
const fox = content.wordbanks['noun-phrase'].items.find((i) => i.id === 'fox') as NounPhraseItem;
const bank = ['fluffy', 'orange', 'blue', 'spotty', 'smooth'];

describe('hint ladder', () => {
  it('climbs one rung at a time and stops at 4', () => {
    let level: HintLevel = 0;
    const seen: HintLevel[] = [];
    for (let i = 0; i < 6; i++) seen.push((level = nextLevel(level)));
    expect(seen).toEqual([1, 2, 3, 4, 4, 4]);
  });

  it('uses the item text for rungs 1 and 2, and the theme lines for rungs 3 and 4', () => {
    expect(hintLine(1, fox.hints, 'first', lines, 'build', 0)).toBe('first');
    expect(hintLine(2, fox.hints, 'first', lines, 'build', 0)).toBe(fox.hints.specific);
    expect(hintLine(4, fox.hints, 'first', lines, 'build', 3)).toBe(lines.hintTogether);
  });

  it('rung 3 says what actually faded: one or some, and "choice" in Spot it but "word" in Build it', () => {
    expect(hintLine(3, fox.hints, 'first', lines, 'build', 1)).toBe("I've faded one word, so there is less to choose from.");
    expect(hintLine(3, fox.hints, 'first', lines, 'build', 2)).toBe("I've faded some words, so there is less to choose from.");
    expect(hintLine(3, fox.hints, 'first', lines, 'spot', 1)).toBe("I've faded one choice, so there is less to choose from.");
    expect(hintLine(3, fox.hints, 'first', lines, 'spot', 2)).toBe("I've faded some choices, so there is less to choose from.");
  });

  it('rung 3 does not claim anything faded when nothing did', () => {
    expect(hintLine(3, fox.hints, 'first', lines, 'build', 0)).toBe(fox.hints.specific);
  });

  it('rung 4 says "the glowing one", which fits words and phrases', () => {
    expect(lines.hintTogether).toMatch(/the glowing one/i);
    expect(lines.hintTogether).not.toMatch(/glowing (word|phrase)/);
  });

  it('counts what is faded in each Spot it task', () => {
    const [which, find] = buildSpotRound([fox, { ...fox, id: 'b' }], 2, () => 0.5) as [WhichMoreTask, FindTask];
    expect(spotFadedCount(2, which, new Set())).toBe(0);
    expect(spotFadedCount(3, which, new Set())).toBe(1);
    expect(spotFadedCount(3, find, new Set())).toBe(2); // "the" and the noun
    expect(spotFadedCount(4, find, new Set([1]))).toBe(2); // found describing words never fade
  });

  it('highlights the picture from rung 2 until the item is finished', () => {
    expect(pictureFocus(1, fox.hints, false)).toEqual([]);
    expect(pictureFocus(2, fox.hints, false)).toEqual(fox.hints.focus);
    expect(pictureFocus(4, fox.hints, true)).toEqual([]);
  });

  it('Spot it fades wrong options from rung 3 and glows the right one at rung 4', () => {
    expect(spotOptionFaded(2, false)).toBe(false);
    expect(spotOptionFaded(3, false)).toBe(true);
    expect(spotOptionFaded(3, true)).toBe(false);
    expect(spotOptionGlowing(3, true)).toBe(false);
    expect(spotOptionGlowing(4, true)).toBe(true);
    expect(spotWordFaded(3, 'noun')).toBe(true);
    expect(spotWordFaded(3, 'adjective')).toBe(false);
  });

  it('Spot it glows the next describing word still to find', () => {
    const task = buildSpotRound([fox, { ...fox, id: 'b' }], 2, () => 0.5)[1] as FindTask;
    expect(glowingWordIndex(3, task, new Set())).toBe(-1);
    expect(glowingWordIndex(4, task, new Set())).toBe(1);
    expect(glowingWordIndex(4, task, new Set([1]))).toBe(2);
    expect(glowingWordIndex(4, task, new Set([1, 2]))).toBe(-1);
  });

  it('Build it fades the tile just tried at rung 3, then every wrong tile at rung 4', () => {
    const none = new Set<string>();
    expect([...fadeAfterMiss(2, none, bank, fox, 'blue')]).toEqual([]);
    const third = fadeAfterMiss(3, none, bank, fox, 'spotty');
    expect([...third]).toEqual(['spotty']);
    const fourth = fadeAfterMiss(4, third, bank, fox, 'blue');
    expect([...fourth].sort()).toEqual(['blue', 'smooth', 'spotty']);
    expect(fourth.has('fluffy') || fourth.has('orange')).toBe(false);
  });

  it('Build it glows the next phrase word that is not placed yet, from rung 4', () => {
    expect(glowingTile(3, fox, new Set())).toBeNull();
    expect(glowingTile(4, fox, new Set())).toBe('fluffy');
    expect(glowingTile(4, fox, new Set(['fluffy']))).toBe('orange');
    expect(glowingTile(4, fox, new Set(['fluffy', 'orange']))).toBeNull();
  });
});
