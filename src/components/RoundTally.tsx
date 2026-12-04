import { useEffect, useState, type CSSProperties } from 'react';
import { Coin } from './Coin';

interface RoundTallyProps {
  coins: number;
  coinName: { one: string; many: string };
  calm: boolean;
}

const STEP_MS = 400;

/** End of round: the snowflakes earned appear one by one while the number counts up. */
export function RoundTally({ coins, coinName, calm }: RoundTallyProps) {
  const [shown, setShown] = useState(calm ? coins : 0);
  useEffect(() => {
    if (calm) {
      setShown(coins);
      return;
    }
    setShown(0);
    const timer = window.setInterval(() => {
      setShown((n) => {
        if (n + 1 >= coins) window.clearInterval(timer);
        return Math.min(coins, n + 1);
      });
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [coins, calm]);

  return (
    <div className="tally" role="status" aria-label={`You earned ${coins} ${coins === 1 ? coinName.one : coinName.many}`}>
      <div className="tally__row" aria-hidden="true">
        {Array.from({ length: coins }, (_, i) => (
          <span key={i} className="tally__flake" style={{ '--d': `${calm ? 0 : (i + 1) * STEP_MS}ms` } as CSSProperties}>
            <Coin size="2.6rem" />
          </span>
        ))}
      </div>
      <span className="tally__number" aria-hidden="true">
        +{shown}
      </span>
    </div>
  );
}
