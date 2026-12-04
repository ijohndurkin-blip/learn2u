import { describe, expect, it } from 'vitest';
import { loadContent } from '../../data/load';
import type { HintLevel, NounPhraseItem } from '../../data/types';
import { buildSpotRound, type FindTask } from './check';
import {
  fadeAfterMiss,
  glowingTile,
  glowingWordIndex,
  hintLine,
  nextLevel,
  pictureFocus,
  spotOptionFaded,
  spotOptionGlowing,
  spotWordFaded,
} from './hints';

const content = loadContent();
const fox = content.wordbanks['noun-phrase'].items.find((i) => i.id === 'fox') as NounPhraseItem;
const bank = ['fluffy', 'orange', 'blue', 'spotty', 'smooth'];

describe('hint ladder', () => {
  it('climbs one rung at a time and stops at 4', () => {
    let level: HintLevel = 0;
    const seen: HintLevel[] = [];
    for (let i = 0; i < 6; i++) seen.push((level = nextLevel(level)));
    expect(seen).toEqual([1, 2, 3, 4, 4, 4]);
  });

  it('uses the item text for each rung, and the activity hint for rung 1', () => {
    expect(hintLine(1, fox.hints, 'first')).toBe('first');
    expect(hintLine(2, fox.hints, 'first')).toBe(fox.hints.specific);
    expect(hintLine(3, fox.hints, 'first')).toBe(fox.hints.easier);
    expect(hintLine(4, fox.hints, 'first')).toBe(fox.hints.together);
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
