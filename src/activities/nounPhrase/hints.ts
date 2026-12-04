import { useRef, useState } from 'react';
import type { HintLadderText, HintLevel, NounPhraseItem, ThemeLines } from '../../data/types';
import { completeHintRecord, recordHintLevel, startHintRecord, type HintRecord } from './hintLog';
import { fitsPicture, type FindTask, type SpotTask } from './check';

/**
 * The hint ladder. Each wrong try on an item moves one rung up, and the child always finishes the item themselves:
 *   1  the item's wondering hint
 *   2  a more specific hint, and a gentle static highlight on part of the picture
 *   3  easier: wrong options fade (they stay in place and stay tappable)
 *   4  "let's do it together": the correct tile glows and the child taps it
 */
export function nextLevel(level: HintLevel): HintLevel {
  return Math.min(level + 1, 4) as HintLevel;
}

/**
 * The line for rungs 2-4. Rung 1 is the activity's own wondering hint, so it is passed in.
 * Rung 3 says what actually faded: one thing or more than one ("choice" in Spot it, "word" in Build it).
 * `fadedCount` is how many things are faded on screen. If nothing faded, rung 3 repeats the rung 2 hint.
 */
export function hintLine(
  level: HintLevel,
  hints: HintLadderText,
  firstHint: string,
  lines: ThemeLines,
  activity: 'spot' | 'build',
  fadedCount: number,
): string {
  if (level <= 1) return firstHint;
  if (level === 2) return hints.specific;
  if (level === 3) {
    if (fadedCount <= 0) return hints.specific;
    const one = activity === 'spot' ? lines.spotFadedOne : lines.buildFadedOne;
    const some = activity === 'spot' ? lines.spotFadedSome : lines.buildFadedSome;
    return fadedCount === 1 ? one : some;
  }
  return lines.hintTogether;
}

/**
 * Parts of the picture to highlight. Only from rung 2, and only while the item is still open.
 * At a level whose hints are spoken only (`highlight` false), the picture is never highlighted.
 */
export function pictureFocus(level: HintLevel, hints: HintLadderText, complete: boolean, highlight = true): string[] {
  return highlight && level >= 2 && !complete ? hints.focus : [];
}

// ---- Spot it ----

/** "Which tells us more": the phrase that tells less fades from rung 3. */
export function spotOptionFaded(level: HintLevel, tellsMore: boolean): boolean {
  return level >= 3 && !tellsMore;
}

/** "Find the describing words": the words that are not describing words fade from rung 3. */
export function spotWordFaded(level: HintLevel, wordClass: string): boolean {
  return level >= 3 && wordClass !== 'adjective';
}

/** How many things are faded in the Spot it task on screen (words that are not describing words, or the phrase that tells less). */
export function spotFadedCount(level: HintLevel, task: SpotTask, found: ReadonlySet<number>): number {
  if (task.kind === 'whichMore') return task.options.filter((o) => spotOptionFaded(level, o.tellsMore)).length;
  return task.words.filter((w, i) => !found.has(i) && spotWordFaded(level, w.wordClass)).length;
}

/** The correct phrase glows on rung 4. */
export function spotOptionGlowing(level: HintLevel, tellsMore: boolean): boolean {
  return level >= 4 && tellsMore;
}

/** The next describing word still to find, which glows on rung 4. */
export function glowingWordIndex(level: HintLevel, task: FindTask, found: ReadonlySet<number>): number {
  if (level < 4) return -1;
  return task.words.findIndex((w, i) => w.wordClass === 'adjective' && !found.has(i));
}

// ---- Build it ----

export function wrongTiles(bank: readonly string[], item: NounPhraseItem): string[] {
  return bank.filter((t) => !fitsPicture(item, t));
}

/** What fades after a miss: rung 3 fades one wrong tile (the one just tried, if there is one), rung 4 fades them all. */
export function fadeAfterMiss(
  level: HintLevel,
  faded: ReadonlySet<string>,
  bank: readonly string[],
  item: NounPhraseItem,
  tried: string | null,
): Set<string> {
  const out = new Set(faded);
  const wrong = wrongTiles(bank, item);
  if (level >= 4) wrong.forEach((t) => out.add(t));
  else if (level === 3) {
    const pick = tried && wrong.includes(tried) && !out.has(tried) ? tried : wrong.find((t) => !out.has(t));
    if (pick) out.add(pick);
  }
  return out;
}

/**
 * The tile that glows on rung 4: the next word of the phrase that is not in a slot yet.
 * With one space only the first phrase word is ever needed.
 */
export function glowingTile(level: HintLevel, item: NounPhraseItem, placed: ReadonlySet<string>, slots = 2): string | null {
  if (level < 4) return null;
  return item.phrase.slice(0, slots).find((w) => !placed.has(w)) ?? null;
}

/** Tracks the rung for the item on screen and records the highest rung reached. In memory only. */
export function useHintLadder(activity: 'spot' | 'build') {
  const [level, setLevel] = useState<HintLevel>(0);
  // Kept in a ref as well, so two misses in the same moment still climb two rungs.
  const levelRef = useRef<HintLevel>(0);
  const recordRef = useRef<HintRecord | null>(null);

  return {
    level,
    /** Call when an item comes on screen. */
    reset(itemId: string, taskKind: string) {
      levelRef.current = 0;
      setLevel(0);
      recordRef.current = startHintRecord(activity, itemId, taskKind);
    },
    /** A try that did not fit the picture. Returns the new rung. */
    miss(): HintLevel {
      const next = nextLevel(levelRef.current);
      levelRef.current = next;
      setLevel(next);
      if (recordRef.current) recordHintLevel(recordRef.current, next);
      return next;
    },
    /** The child finished the item. Returns the highest rung it took (0 = no hints). */
    complete(): HintLevel {
      if (recordRef.current) completeHintRecord(recordRef.current);
      return levelRef.current;
    },
  };
}
