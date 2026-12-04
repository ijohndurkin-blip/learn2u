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
  audio: string | null;
}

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
  praise: string[];
  nextItem: string;
  celebrateSpot: string;
  celebrateBuild: string;
  chooseNext: string;
}

export interface Theme {
  id: string;
  name: string;
  colours: Record<'sky' | 'skyLight' | 'snow' | 'panel' | 'ink' | 'accent', string>;
  mascot: { name: string; image: string; alt: string };
  lines: ThemeLines;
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
}
