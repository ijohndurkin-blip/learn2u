import type { CSSProperties, ReactNode } from 'react';
import { SpeakButton } from './SpeakButton';
import { InlineSvg } from './InlineSvg';
import { useRewards } from '../rewards/RewardsContext';
import type { RewardsState } from '../rewards/store';

interface PipFigureProps {
  /** Change this number to make Pip hop and flap (each correct answer). */
  cheerKey?: number;
  dancing?: boolean;
  /** Show Pip in these clothes instead of what Pip is wearing now (wardrobe previews). */
  wearing?: RewardsState['wearing'];
  className?: string;
  /** Previews in the wardrobe are described by their card instead. */
  decorative?: boolean;
}

/**
 * Pip, drawn inline so the wings, eyes and scarf can move. Blinks and bobs when idle,
 * hops and flaps on a correct answer, and does a big silly dance at the end of a round.
 * Smooth movement only: nothing flashes.
 */
export function PipFigure({ cheerKey, dancing, wearing, className, decorative }: PipFigureProps) {
  const pip = useRewards().look(wearing);
  const classes = [
    'pip',
    'mascot__img',
    dancing ? 'is-dancing' : '',
    cheerKey ? `cheer-${cheerKey % 2}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const style = pip.scarfColour ? ({ '--pip-scarf': pip.scarfColour } as CSSProperties) : undefined;
  return (
    <div className={classes} style={style} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : pip.alt}>
      <div className="pip__bob">
        <div className="pip__act">
          <InlineSvg svg={pip.svg} />
          {pip.layers.map((l) => (
            <InlineSvg key={l.id} svg={l.svg} className="pip__layer" />
          ))}
        </div>
      </div>
    </div>
  );
}

interface MascotProps {
  line: string;
  icon?: ReactNode;
  dancing?: boolean;
  big?: boolean;
  cheerKey?: number;
}

/** The mascot with a speech bubble. Every line can be heard again with the speaker button. */
export function Mascot({ line, icon, dancing, big, cheerKey }: MascotProps) {
  return (
    <div className={`mascot${big ? ' mascot--big' : ''}`}>
      <PipFigure dancing={dancing} cheerKey={cheerKey} />
      <div className="bubble" aria-live="polite">
        {icon && <span className="bubble__icon">{icon}</span>}
        <p className="bubble__text">{line}</p>
        <SpeakButton text={line} />
      </div>
    </div>
  );
}
