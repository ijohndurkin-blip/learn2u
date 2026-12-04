import { useEffect, useMemo, useRef, useState } from 'react';
import type { Activity, Content } from '../../data/types';
import { chime, speak } from '../../audio/speak';
import { playSfx } from '../../audio/sfx';
import { Mascot } from '../../components/Mascot';
import { Picture } from '../../components/Picture';
import { Tile } from '../../components/Tile';
import { Icon } from '../../components/Icon';
import { allFound, buildSpotRound, capitalise, fillLine, type SpotTask } from './check';
import { glowingWordIndex, hintLine, pictureFocus, spotFadedCount, spotOptionFaded, spotOptionGlowing, spotWordFaded, useHintLadder } from './hints';

interface SpotItProps {
  content: Content;
  activity: Activity;
  onProgress: (done: number, total: number) => void;
  /** Called once when an item is finished, with where the reward should fly from. */
  onItemComplete?: (from: Element | null) => void;
  onDone: () => void;
}

/** Spot it: recognise expanded noun phrases and the describing words inside them. */
export function SpotIt({ content, activity, onProgress, onItemComplete, onDone }: SpotItProps) {
  const { theme, wordClasses, svgs } = content;
  const items = content.wordbanks[activity.wordbank].items;
  const round = useMemo(() => buildSpotRound(items, activity.roundSize), [items, activity.roundSize]);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [chosen, setChosen] = useState<number | null>(null);
  const [line, setLine] = useState('');
  const [complete, setComplete] = useState(false);
  const [cheer, setCheer] = useState(0);
  const [react, setReact] = useState(0);
  const answerRef = useRef<HTMLDivElement>(null);
  const ladder = useHintLadder('spot');
  const { level } = ladder;

  const task: SpotTask = round[index];
  const vars = { noun: task.item.noun };
  const prompt = fillLine(task.kind === 'whichMore' ? theme.lines.whichMorePrompt : theme.lines.findPrompt, vars);

  useEffect(() => {
    setFound(new Set());
    setChosen(null);
    setComplete(false);
    setReact(0);
    ladder.reset(task.item.id, task.kind);
    setLine(prompt);
    speak(prompt);
    onProgress(index, round.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  function praise(): string {
    const p = theme.lines.praise;
    return p[Math.floor(Math.random() * p.length)];
  }

  function succeed(phrase: string) {
    const said = `${praise()} ${capitalise(phrase)}.`;
    setComplete(true);
    ladder.complete();
    setLine(said);
    chime();
    playSfx('cheer');
    setCheer((c) => c + 1);
    setReact((r) => r + 1);
    speak(said);
    onItemComplete?.(answerRef.current);
  }

  /** A try that did not fit: Pip moves one rung up the hint ladder. Rung 1 is the usual wondering. */
  function wonder(firstHint: string) {
    const rung = ladder.miss();
    const hint = hintLine(rung, task.item.hints, firstHint, theme.lines, 'spot', spotFadedCount(rung, task, found));
    setLine(hint);
    speak(hint);
  }

  function next() {
    if (index + 1 < round.length) setIndex(index + 1);
    else {
      onProgress(round.length, round.length);
      onDone();
    }
  }

  return (
    <div className="stage">
      <Picture svg={svgs[task.item.picture]} alt={task.item.alt} reaction={task.item.reaction} reactKey={react} focus={pictureFocus(level, task.item.hints, complete)} />
      <div className="task">
        <Mascot line={line} icon={<Icon name="magnifier" />} cheerKey={cheer} />

        {task.kind === 'whichMore' ? (
          <div className="choices" role="group" aria-label="Which tells us more?" ref={answerRef}>
            {task.options.map((o, i) => (
              <button
                key={o.text}
                type="button"
                aria-label={o.text}
                className={`choice${chosen === i && o.tellsMore ? ' is-right' : ''}${spotOptionFaded(level, o.tellsMore) ? ' is-faded' : ''}${!complete && spotOptionGlowing(level, o.tellsMore) ? ' is-glowing' : ''}`}
                disabled={complete}
                onClick={() => {
                  if (o.tellsMore) {
                    setChosen(i);
                    succeed(o.text);
                  } else {
                    wonder(fillLine(theme.lines.whichMoreHint, vars));
                  }
                }}
              >
                {chosen === i && o.tellsMore && <Icon name="tick" />}
                <span>{o.text}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="phrase-row" role="group" aria-label="Words in the phrase" ref={answerRef}>
            {task.words.map((w, i) => {
              const isFound = found.has(i);
              const glowIndex = complete ? -1 : glowingWordIndex(level, task, found);
              return (
                <Tile
                  key={`${w.text}-${i}`}
                  text={w.text}
                  wordClass={isFound ? w.wordClass : undefined}
                  styles={wordClasses}
                  className={isFound ? 'is-found' : ''}
                  faded={!isFound && spotWordFaded(level, w.wordClass)}
                  glowing={i === glowIndex}
                  onClick={() => {
                    if (complete || isFound) return;
                    if (w.wordClass !== 'adjective') {
                      wonder(fillLine(theme.lines.findHint, vars));
                      return;
                    }
                    const nextFound = new Set(found).add(i);
                    setFound(nextFound);
                    if (allFound(task, nextFound)) succeed(task.words.map((x) => x.text).join(' '));
                    else {
                      chime();
                      setCheer((c) => c + 1);
                      speak(w.text);
                    }
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="next-row">
          {complete && (
            <button type="button" className="next-button" onClick={next}>
              <span>{theme.lines.nextItem}</span>
              <Icon name="arrow" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
