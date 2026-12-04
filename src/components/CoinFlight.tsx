import type { AnimationEvent, CSSProperties } from 'react';
import { useRewards } from '../rewards/RewardsContext';
import { Coin } from './Coin';

/**
 * Snowflakes flying along a gentle arc: the outer span moves sideways at a steady
 * pace while the inner span moves up and down with easing, so the path curves.
 */
export function CoinFlight() {
  const { flights, land } = useRewards();
  return (
    <div className="coin-flights" aria-hidden="true">
      {flights.map((f) => {
        const style = {
          left: `${f.from.x}px`,
          top: `${f.from.y}px`,
          '--dx': `${f.to.x - f.from.x}px`,
          '--dy': `${f.to.y - f.from.y}px`,
          animationDelay: `${f.delay}ms`,
        } as CSSProperties;
        return (
          <span
            key={f.id}
            className={`coin-flight coin-flight--${f.kind}`}
            style={style}
            onAnimationEnd={(e: AnimationEvent) => {
              if (e.target === e.currentTarget) land(f.id);
            }}
          >
            <span className="coin-flight__y" style={{ animationDelay: `${f.delay}ms` }}>
              <Coin size="2.2rem" />
            </span>
          </span>
        );
      })}
    </div>
  );
}
