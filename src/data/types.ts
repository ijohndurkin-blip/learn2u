export interface Objective {
  id: string;
  plainWords: string;
  statutoryText: string[];
  sourceUrls: string[];
  verified: string | null;
}

export type WordClass = 'determiner' | 'adjective' | 'noun';

export interface WordClassStyle {
  childName: string;
  colour: string;
  shape: 'square' | 'cloud' | 'rounded';
  icon: 'none' | 'sparkle' | 'star';
}

export interface Concept {
  id: string;
  childName: string;
  icon: string;
  objectiveIds: string[];
}

export interface Activity {
  id: string;
  stage: number;
  step: 'spot' | 'build';
  title: string;
  concept: string;
  objectiveIds: string[];
  roundSize: number;
  wordbank: string;
}

/** How far up the hint ladder a child has had to go on one item. 0 means no hint was needed. */
export type HintLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Hint text for one item. Miss 1 is the item's `hint`. Always invitations or wonderings, never commands.
 * Misses 3 and 4 use the theme's lines (they depend on what faded, not on the item).
 */
export interface HintLadderText {
  /** Miss 2: a more specific spoken hint, with the picture parts named in `focus` highlighted. */
  specific: string;
  /** Names of parts of the picture (data-hint markers in its SVG) to highlight at miss 2. */
  focus: string[];
}

export interface NounPhraseItem {
  id: string;
  picture: string;
  alt: string;
  determiner: string;
  noun: string;
  sizeComparison: boolean;
  fits: string[];
  notFits: string[];
  phrase: string[];
  hint: string;
  hints: HintLadderText;
  /** How the pictured animal or object reacts when its phrase is complete. */
  reaction: Reaction;
  audio: string | null;
}

export const REACTIONS = ['hop', 'wiggle', 'sway'] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface WordBank {
  _rules?: string;
  items: NounPhraseItem[];
}

export interface ThemeLines {
  welcome: string;
  chooseStart: string;
  whichMorePrompt: string;
  whichMoreHint: string;
  findPrompt: string;
  findHint: string;
  buildPrompt: string;
  buildEmptySlot: string;
  /** Miss 3, said to match what faded: one thing, or more than one. "choice" in Spot it, "word" in Build it. */
  spotFadedOne: string;
  spotFadedSome: string;
  buildFadedOne: string;
  buildFadedSome: string;
  /** Miss 4: the right one glows. Fits words and phrases alike. */
  hintTogether: string;
  praise: string[];
  nextItem: string;
  celebrateSpot: string;
  celebrateBuild: string;
  chooseNext: string;
  roundCoins: string;
  wardrobeTitle: string;
  wardrobeWelcome: string;
  wardrobeBuy: string;
  wardrobeBought: string;
  wardrobeSaveUp: string;
  wardrobeWear: string;
  wardrobeTakeOff: string;
  wardrobeBack: string;
  wardrobeYes: string;
  wardrobeNotNow: string;
}

export interface Theme {
  id: string;
  name: string;
  colours: Record<'sky' | 'skyLight' | 'snow' | 'panel' | 'ink' | 'accent', string>;
  mascot: { name: string; image: string; alt: string; altBase: string };
  coin: { one: string; many: string };
  /** Colours for the end-of-round confetti. */
  confetti: string[];
  lines: ThemeLines;
}

export const OUTFIT_SLOTS = ['head', 'face', 'neck'] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

/** Something Pip can wear. Bought once with snowflakes and kept for good. */
export interface WardrobeItem {
  id: string;
  name: string;
  slot: OutfitSlot;
  price: number;
  /** An SVG drawn in the mascot's viewBox, layered on top of Pip (head and face items). */
  asset?: string;
  /** Scarves only change the colour of Pip's scarf. */
  scarfColour?: string;
  /** The free item Pip starts with (one neck item). */
  default?: boolean;
}

export interface Wardrobe {
  _rules?: string;
  items: WardrobeItem[];
}

/** Everything the game needs, resolved for the active theme. */
export interface Content {
  objectives: Objective[];
  concepts: Concept[];
  wordClasses: Record<WordClass, WordClassStyle>;
  activities: Activity[];
  theme: Theme;
  wordbanks: Record<string, WordBank>;
  /** Asset filename -> bundled URL, for the active theme. */
  assets: Record<string, string>;
  /** SVG asset filename -> markup ready to inline (ids scoped, hidden from screen readers). */
  svgs: Record<string, string>;
  wardrobe: Wardrobe;
  /** Snowflakes earned for each completed item. Fixed: never random, never reduced by hints. */
  coinsPerItem: number;
}
