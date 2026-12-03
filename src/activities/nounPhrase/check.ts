import type { NounPhraseItem } from '../../data/types';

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

/** A Spot it round: alternates "which tells us more?" and "find the describing words". */
export function buildSpotRound(items: NounPhraseItem[], size: number, rng: Rng = Math.random): SpotTask[] {
  const picked = shuffle(items, rng).slice(0, Math.min(size, items.length));
  return picked.map((item, i): SpotTask => {
    if (i % 2 === 0) {
      return {
        kind: 'whichMore',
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
      kind: 'find',
      item,
      words: [
        { text: item.determiner, wordClass: 'determiner' },
        ...item.phrase.map((text) => ({ text, wordClass: 'adjective' as const })),
        { text: item.noun, wordClass: 'noun' },
      ],
    };
  });
}

export function allFound(task: FindTask, found: ReadonlySet<number>): boolean {
  return task.words.every((w, i) => w.wordClass !== 'adjective' || found.has(i));
}

// ---- Build it ----

export const ADJECTIVE_SLOTS = ['adj1', 'adj2'] as const;
export type SlotId = (typeof ADJECTIVE_SLOTS)[number];

/** Bank tiles: up to 3 fitting words, topped up to 5 with non-fitting words (at least 2), shuffled. */
export function bankTilesFor(item: NounPhraseItem, rng: Rng = Math.random): string[] {
  const fits = item.fits.slice(0, 3);
  const notFits = item.notFits.slice(0, Math.max(2, 5 - fits.length));
  return shuffle([...fits, ...notFits], rng);
}

export function isPhraseComplete(slots: Record<string, string | null>): boolean {
  return ADJECTIVE_SLOTS.every((id) => slots[id] != null);
}
