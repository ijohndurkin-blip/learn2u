import { useRewards } from '../rewards/RewardsContext';
import { Coin } from './Coin';

interface CoinCounterProps {
  coinName: { one: string; many: string };
  onOpen: () => void;
}

/** The snowflake total, top right. Tapping it opens Pip's wardrobe. */
export function CoinCounter({ coinName, onOpen }: CoinCounterProps) {
  const { shownCoins, pulse, counterRef } = useRewards();
  const name = shownCoins === 1 ? coinName.one : coinName.many;
  return (
    <button
      ref={counterRef}
      type="button"
      className={`coin-counter${pulse.key ? ` pulse-${pulse.key % 2}` : ''}`}
      aria-label={`${shownCoins} ${name}. Open Pip's wardrobe.`}
      onClick={onOpen}
    >
      <Coin size="1.7em" />
      <span className="coin-counter__number" aria-live="polite">
        {shownCoins}
      </span>
      {pulse.key > 0 && (
        <span key={pulse.key} className="coin-counter__added" aria-hidden="true">
          +{pulse.added}
        </span>
      )}
    </button>
  );
}
