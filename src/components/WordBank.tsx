import type { WordClass, WordClassStyle } from '../data/types';
import type { useDrag } from '../dragdrop/useDrag';
import { Tile } from './Tile';

interface WordBankProps {
  tiles: string[];
  placed: Set<string>;
  selected: string | null;
  wordClass: WordClass;
  styles: Record<WordClass, WordClassStyle>;
  drag: ReturnType<typeof useDrag>;
  nudge: { tile: string; key: number } | null;
  onTap: (tile: string) => void;
  /** Hint ladder: tiles that dim, and the one tile that glows. */
  faded?: ReadonlySet<string>;
  glowing?: string | null;
}

/** The bank of tiles to choose from. Placed tiles leave a gap, so the layout never jumps. */
export function WordBank({ tiles, placed, selected, wordClass, styles, drag, nudge, onTap, faded, glowing }: WordBankProps) {
  return (
    <div className="word-bank" role="group" aria-label="Word bank">
      {tiles.map((t) =>
        placed.has(t) ? (
          <span key={t} className="tile tile--ghost" aria-hidden="true">
            <span className="tile__text">{t}</span>
          </span>
        ) : (
          <Tile
            key={t}
            text={t}
            wordClass={wordClass}
            styles={styles}
            draggable
            selected={selected === t}
            faded={faded?.has(t)}
            glowing={glowing === t}
            nudgeKey={nudge?.tile === t ? nudge.key : undefined}
            onClick={() => onTap(t)}
            {...drag.bind(t)}
          />
        ),
      )}
    </div>
  );
}
