import type { CSSProperties, HTMLAttributes } from 'react';
import type { WordClass, WordClassStyle } from '../data/types';
import { Icon } from './Icon';

interface TileProps extends Omit<HTMLAttributes<HTMLButtonElement>, 'style'> {
  text: string;
  /** Word class styling (colour + shape + icon). Omit to show a plain, neutral tile. */
  wordClass?: WordClass;
  styles: Record<WordClass, WordClassStyle>;
  selected?: boolean;
  /** Draggable tiles need touch-action: none so the page does not scroll. */
  draggable?: boolean;
  /** Change this to replay the gentle "not this one" nudge. */
  nudgeKey?: number;
  fixed?: boolean;
}

/** A word tile. Colour is never the only cue: each word class also has its own shape and icon. */
export function Tile({ text, wordClass, styles, selected, draggable, nudgeKey, fixed, className, ...rest }: TileProps) {
  const s = wordClass ? styles[wordClass] : undefined;
  const style = s ? ({ '--tile-colour': s.colour } as CSSProperties) : undefined;
  const classes = [
    'tile',
    s ? `tile--shape-${s.shape}` : 'tile--neutral',
    selected ? 'is-selected' : '',
    draggable ? 'is-draggable' : '',
    fixed ? 'is-fixed' : '',
    nudgeKey ? `nudge-${nudgeKey % 2}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = s ? `${text}, ${s.childName}` : text;
  return (
    <button type="button" className={classes} style={style} aria-label={label} aria-pressed={selected} disabled={fixed} {...rest}>
      {s && s.icon !== 'none' && (
        <span className="tile__icon">
          <Icon name={s.icon} />
        </span>
      )}
      <span className="tile__text">{text}</span>
    </button>
  );
}
