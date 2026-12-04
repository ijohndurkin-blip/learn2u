import type { BankSpec, NounPhraseItem } from '../../data/types';

export type Rng = () => number;

export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Fills {placeholders} in a line of mascot speech. */
export function fillLine(line: string, vars: Record<string, string>): string {
  return line.replace(/\{(\w+)\}/g, (whole, key: string) => vars[key] ?? whole);
}

/** Capital letter at the start, so spoken and shown lines are properly punctuated. */
export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Does this describing word match the picture? */
export function fitsPicture(item: NounPhraseItem, word: string): boolean {
  return item.fits.includes(word);
}

export function plainPhrase(item: NounPhraseItem): string {
  return `${item.determiner} ${item.noun}`;
}

export function expandedPhrase(item: NounPhraseItem, adjectives: string[] = item.phrase): string {
  return [item.determiner, ...adjectives, item.noun].join(' ');
}

// ---- Spot it ----

export interface WhichMoreTask {
  kind: 'whichMore';
  item: NounPhraseItem;
  /** The two phrases, in display order. */
  options: { text: string; tellsMore: boolean }[];
}

export interface FindTask {
  kind: 'find';
  item: NounPhraseItem;
  words: { text: string; wordClass: 'determiner' | 'adjective' | 'noun' }[];
}

export type SpotTask = WhichMoreTask | FindTask;

/** One Spot it task for a picture. The level decides which kind. */
export function buildSpotTask(item: NounPhraseItem, kind: 'whichMore' | 'find', rng: Rng = Math.random): SpotTask {
  if (kind === 'whichMore') {
    return {
      kind,
      item,
      options: shuffle(
        [
          { text: plainPhrase(item), tellsMore: false },
          { text: expandedPhrase(item), tellsMore: true },
        ],
        rng,
      ),
    };
  }
  return {
    kind,
    item,
    words: [
      { text: item.determiner, wordClass: 'determiner' },
      ...item.phrase.map((text) => ({ text, wordClass: 'adjective' as const })),
      { text: item.noun, wordClass: 'noun' },
    ],
  };
}

/** The pictures for one round: different pictures, in a random order. */
export function pickRound(items: readonly NounPhraseItem[], size: number, rng: Rng = Math.random): NounPhraseItem[] {
  return shuffle(items, rng).slice(0, Math.min(size, items.length));
}

export function allFound(task: FindTask, found: ReadonlySet<number>): boolean {
  return task.words.every((w, i) => w.wordClass !== 'adjective' || found.has(i));
}

// ---- Build it ----

export const ADJECTIVE_SLOTS = ['adj1', 'adj2'] as const;
export type SlotId = (typeof ADJECTIVE_SLOTS)[number];

/** The spaces in the phrase at a level: one or two. */
export function slotIdsFor(count: number): SlotId[] {
  return ADJECTIVE_SLOTS.slice(0, count);
}

/**
 * Bank tiles for a Build it level, shuffled. The item's own phrase words come first, so they are always in the bank.
 * `bank.fits` of the fitting words, then non-fitting words from the level's list up to `bank.tiles`
 * (at least 2, or the whole list when `tiles` is null).
 */
export function bankTilesFor(item: NounPhraseItem, bank: BankSpec, rng: Rng = Math.random): string[] {
  const ordered = [...item.phrase, ...item.fits.filter((w) => !item.phrase.includes(w))];
  const fits = bank.fits == null ? ordered : ordered.slice(0, bank.fits);
  const pool = item[bank.distractors];
  const count = bank.tiles == null ? pool.length : Math.max(2, bank.tiles - fits.length);
  return shuffle([...fits, ...pool.slice(0, count)], rng);
}

export function isPhraseComplete(
  slots: Record<string, string | null>,
  ids: readonly string[] = ADJECTIVE_SLOTS,
): boolean {
  return ids.every((id) => slots[id] != null);
}
