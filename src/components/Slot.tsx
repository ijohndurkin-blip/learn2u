import type { WordClass, WordClassStyle } from '../data/types';
import { Icon } from './Icon';
import { Tile } from './Tile';

interface SlotProps {
  id: string;
  tile: string | null;
  wordClass: WordClass;
  styles: Record<WordClass, WordClassStyle>;
  highlighted: boolean;
  onTap: () => void;
}

/** A space in the phrase where a word tile can go. Drop target for drags; tap target for tap-to-place. */
export function Slot({ id, tile, wordClass, styles, highlighted, onTap }: SlotProps) {
  const s = styles[wordClass];
  if (tile) {
    return (
      <span className="slot slot--filled" data-slot-id={id}>
        <Tile text={tile} wordClass={wordClass} styles={styles} onClick={onTap} />
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`slot slot--empty tile--shape-${s.shape}${highlighted ? ' is-over' : ''}`}
      data-slot-id={id}
      aria-label={`Empty space for a ${s.childName}`}
      onClick={onTap}
    >
      <Icon name={s.icon === 'none' ? 'hand' : s.icon} size="1.4em" />
    </button>
  );
}
