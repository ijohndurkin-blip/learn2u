import type { Reaction } from '../data/types';
import { InlineSvg } from './InlineSvg';

interface PictureProps {
  svg: string;
  alt: string;
  /** How the animal or object reacts when its phrase is complete. */
  reaction?: Reaction;
  /** Change this number (from 0) to play the reaction. */
  reactKey?: number;
}

export function Picture({ svg, alt, reaction, reactKey }: PictureProps) {
  const classes = ['picture', reaction ? `react-${reaction}` : '', reactKey ? `react-${reactKey % 2}` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <figure className={classes}>
      <InlineSvg svg={svg} label={alt} className="picture__art" />
    </figure>
  );
}
