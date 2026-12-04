import { useEffect, useMemo, useState } from 'react';
import type { Content, HintLevel, NounPhraseItem } from '../../data/types';
import { speak } from '../../audio/speak';
import { useAdaptive } from '../../adaptive/AdaptiveContext';
import { Mascot } from '../../components/Mascot';
import { InlineSvg } from '../../components/InlineSvg';
import { Icon } from '../../components/Icon';
import type { ActivityStep } from '../../components/NextStrip';
import { SpotIt } from './SpotIt';
import { BuildIt } from './BuildIt';
import { pickRound } from './check';

interface RoundProps {
  content: Content;
  /** Where the round is: items finished, items in the round, and the type of activity on screen. */
  onProgress: (done: number, total: number, step: ActivityStep) => void;
  /** An item was finished: the reward flies from here. */
  onItemComplete: (from: Element | null) => void;
  /** The last item is finished. Says which type of activity it was. */
  onDone: (last: ActivityStep) => void;
}

/**
 * One round of describing words. The game, not the child, picks the type of task for each item from the current
 * level (the child sees only the next activity, never a level). The child picks which picture to start with.
 * A level change after a finished item shows up in the next item's task. A move up is held back until the next round
 * (that is the engine's job); a move back starts with the next item.
 */
export function Round({ content, onProgress, onItemComplete, onDone }: RoundProps) {
  const { theme, svgs, adaptation: cfg, activities } = content;
  const adaptive = useAdaptive();
  const stepOf = (level: number): ActivityStep => activities.find((a) => a.id === adaptive.levelDef(level).activity)!.step;

  // The level of the item on screen is fixed while the item is on screen: a change after it is finished shows up in the next one.
  const [level, setLevel] = useState(adaptive.level);
  const def = adaptive.levelDef(level);
  const bank = content.wordbanks[activities.find((a) => a.id === def.activity)!.wordbank].items;
  const pictures = useMemo(() => pickRound(bank, cfg.roundSize), [bank, cfg.roundSize]);
  const [order, setOrder] = useState<NounPhraseItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const total = pictures.length;
  const step = stepOf(level);

  // Before the first item starts, a level the teacher sets still counts.
  useEffect(() => {
    if (!order) setLevel(adaptive.level);
  }, [order, adaptive.level]);

  useEffect(() => {
    onProgress(index, total, step);
    if (!order) speak(theme.lines.choosePicture);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, order, step]);

  function complete(item: NounPhraseItem, from: Element | null, hintStep: HintLevel) {
    onItemComplete(from);
    adaptive.recordItem(item.noun, level, hintStep);
  }

  function next() {
    if (index + 1 < total) {
      setIndex(index + 1);
      setLevel(adaptive.level);
    } else {
      onProgress(total, total, step);
      onDone(step);
    }
  }

  if (!order) {
    return (
      <div className="choose-picture">
        <Mascot line={theme.lines.choosePicture} icon={<Icon name={step === 'spot' ? 'magnifier' : 'blocks'} />} />
        <div className="picture-choices" role="group" aria-label="Pictures to start with">
          {pictures.slice(0, cfg.firstPictureChoices).map((item) => (
            <button
              key={item.id}
              type="button"
              className="picture-choice"
              aria-label={item.alt}
              onClick={() => setOrder([item, ...pictures.filter((p) => p !== item)])}
            >
              <InlineSvg svg={svgs[item.picture]} className="picture-choice__art" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const item = order[index];
  return def.task === 'build' ? (
    <BuildIt key={index} content={content} item={item} levelDef={def} onComplete={(from, hint) => complete(item, from, hint)} onNext={next} />
  ) : (
    <SpotIt key={index} content={content} item={item} levelDef={def} onComplete={(from, hint) => complete(item, from, hint)} onNext={next} />
  );
}
