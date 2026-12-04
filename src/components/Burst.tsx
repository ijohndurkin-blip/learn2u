import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from './Icon';

interface BurstProps {
  /** Confetti colours, from the theme. */
  colours: string[];
}

const PIECES = 36;
const LIFE_MS = 2600;
// A fixed scatter pattern: the same every time, so nothing about the reward is random.
const SPREAD = [0.9, 0.62, 1, 0.74, 0.85, 0.55, 0.95, 0.7, 0.8, 0.66, 1, 0.6];

/** A one-off burst of confetti and snowflakes from the middle of the screen. Pieces move, turn and fade: colours never flash. */
export function Burst({ colours }: BurstProps) {
  const [alive, setAlive] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setAlive(false), LIFE_MS);
    return () => window.clearTimeout(t);
  }, []);
  if (!alive) return null;
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.12;
        const dist = 26 + SPREAD[i % SPREAD.length] * 22; // in vmin
        const style = {
          '--x': `${(Math.cos(angle) * dist).toFixed(1)}vmin`,
          '--y': `${(Math.sin(angle) * dist * 0.75 - 8).toFixed(1)}vmin`,
          '--r': `${((i % 2 ? 1 : -1) * (120 + (i % 5) * 60)).toFixed(0)}deg`,
          '--c': colours[i % colours.length],
          animationDelay: `${(i % 4) * 40}ms`,
        } as CSSProperties;
        const flake = i % 3 === 0;
        return (
          <span key={i} className={flake ? 'burst__piece burst__piece--flake' : 'burst__piece'} style={style}>
            {flake && <Icon name="snowflake" size="1.6rem" />}
          </span>
        );
      })}
    </div>
  );
}
