import { useEffect, useRef } from 'react';
import type { Reaction } from '../data/types';
import { InlineSvg } from './InlineSvg';

interface PictureProps {
  svg: string;
  alt: string;
  /** How the animal or object reacts when its phrase is complete. */
  reaction?: Reaction;
  /** Change this number (from 0) to play the reaction. */
  reactKey?: number;
  /** Parts of the picture to highlight softly (data-hint markers in the SVG). Static: nothing flashes. */
  focus?: string[];
}

export function Picture({ svg, alt, reaction, reactKey, focus }: PictureProps) {
  const ref = useRef<HTMLElement>(null);
  const classes = ['picture', reaction ? `react-${reaction}` : '', reactKey ? `react-${reactKey % 2}` : '']
    .filter(Boolean)
    .join(' ');
  const focusKey = (focus ?? []).join(' ');
  useEffect(() => {
    const names = focusKey.split(' ').filter(Boolean);
    ref.current?.querySelectorAll<SVGElement>('[data-hint]').forEach((el) => {
      el.classList.toggle('is-hinted', names.includes(el.getAttribute('data-hint') ?? ''));
    });
  }, [focusKey, svg]);
  return (
    <figure className={classes} ref={ref}>
      <InlineSvg svg={svg} label={alt} className="picture__art" />
    </figure>
  );
}
