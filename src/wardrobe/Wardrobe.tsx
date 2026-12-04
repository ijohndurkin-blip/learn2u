import { useEffect, useRef, useState } from 'react';
import type { Content, WardrobeItem } from '../data/types';
import { speak } from '../audio/speak';
import { fillLine } from '../activities/nounPhrase/check';
import { useRewards } from '../rewards/RewardsContext';
import { canBuy } from '../rewards/store';
import { PipFigure } from '../components/Mascot';
import { SpeakButton } from '../components/SpeakButton';
import { Coin } from '../components/Coin';
import { Icon } from '../components/Icon';

interface WardrobeProps {
  content: Content;
  onClose: () => void;
}

const SLOT_ORDER = { neck: 0, face: 1, head: 2 } as const;

/**
 * Pip's wardrobe: snowflakes buy outfits that Pip then wears. Prices are fixed,
 * outfits are kept for good, and nothing here can be lost.
 */
export function Wardrobe({ content, onClose }: WardrobeProps) {
  const { theme } = content;
  const lines = theme.lines;
  const rewards = useRewards();
  const { state } = rewards;
  const items = [...content.wardrobe.items].sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] || a.price - b.price);
  const [line, setLine] = useState(lines.wardrobeWelcome);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [cheer, setCheer] = useState(0);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const coinName = (n: number) => (n === 1 ? theme.coin.one : theme.coin.many);

  useEffect(() => {
    speak(lines.wardrobeWelcome);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function say(text: string) {
    setLine(text);
    speak(text);
  }

  function tap(item: WardrobeItem) {
    const owned = state.owned.includes(item.id);
    const wearing = state.wearing[item.slot] === item.id;
    const vars = { outfit: item.name, price: String(item.price), coinName: coinName(item.price) };
    setConfirming(null);
    if (wearing) {
      if (item.slot === 'neck') say(fillLine(lines.wardrobeWear, vars));
      else {
        rewards.takeOff(item.slot);
        say(fillLine(lines.wardrobeTakeOff, vars));
      }
    } else if (owned) {
      rewards.wear(item);
      setCheer((c) => c + 1);
      say(fillLine(lines.wardrobeWear, vars));
    } else if (canBuy(state, item)) {
      setConfirming(item.id);
      say(fillLine(lines.wardrobeBuy, vars));
    } else {
      const more = item.price - state.coins;
      say(fillLine(lines.wardrobeSaveUp, { ...vars, more: String(more), coinName: coinName(more) }));
    }
  }

  function confirmBuy(item: WardrobeItem) {
    setConfirming(null);
    if (rewards.buy(item, cardRefs.current[item.id])) {
      setCheer((c) => c + 1);
      say(fillLine(lines.wardrobeBought, { outfit: item.name }));
    }
  }

  return (
    <section className="wardrobe" aria-label={lines.wardrobeTitle}>
      <div className="wardrobe__side">
        <h1 className="wardrobe__title">
          <Icon name="hanger" size="1.2em" />
          {lines.wardrobeTitle}
        </h1>
        <PipFigure className="wardrobe__pip" cheerKey={cheer} />
        <div className="bubble" aria-live="polite">
          <p className="bubble__text">{line}</p>
          <SpeakButton text={line} />
        </div>
        <button type="button" className="big-choice is-suggested wardrobe__back" onClick={onClose}>
          <Icon name="arrow" size="1.2em" />
          <span>{lines.wardrobeBack}</span>
        </button>
      </div>

      <div className="wardrobe__grid" role="group" aria-label="Outfits">
        {items.map((item) => {
          const owned = state.owned.includes(item.id);
          const wearing = state.wearing[item.slot] === item.id;
          const affordable = canBuy(state, item);
          const more = item.price - state.coins;
          const status = wearing ? 'is-wearing' : owned ? 'is-owned' : affordable ? 'is-affordable' : 'is-saving';
          return (
            <div key={item.id} className={`outfit-card ${status}`} ref={(el) => void (cardRefs.current[item.id] = el)}>
              <button type="button" className="outfit-card__main" onClick={() => tap(item)}>
                <PipFigure decorative className="outfit-card__pip" wearing={{ ...state.wearing, [item.slot]: item.id }} />
                <span className="outfit-card__name">{item.name}</span>
                <span className="outfit-card__status">
                  {wearing ? (
                    <>
                      <Icon name="tick" /> Wearing
                    </>
                  ) : owned ? (
                    'Put it on'
                  ) : affordable ? (
                    <>
                      <Coin size="1.3em" /> {item.price}
                    </>
                  ) : (
                    <>
                      <span>
                        <Coin size="1.3em" /> {item.price}
                      </span>
                      <span className="outfit-card__more">
                        Collect {more} more
                        <span className="saving-bar" aria-hidden="true">
                          <span style={{ width: `${Math.round((state.coins / item.price) * 100)}%` }} />
                        </span>
                      </span>
                    </>
                  )}
                </span>
              </button>
              {confirming === item.id && (
                <div className="outfit-card__confirm">
                  <button type="button" className="confirm-yes" onClick={() => confirmBuy(item)}>
                    {lines.wardrobeYes}
                  </button>
                  <button type="button" className="confirm-no" onClick={() => setConfirming(null)}>
                    {lines.wardrobeNotNow}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
