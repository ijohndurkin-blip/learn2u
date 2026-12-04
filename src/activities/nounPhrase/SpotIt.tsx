import { useEffect, useMemo, useState } from 'react';
import type { Activity, Content } from '../../data/types';
import { chime, speak } from '../../audio/speak';
import { Mascot } from '../../components/Mascot';
import { Picture } from '../../components/Picture';
import { Tile } from '../../components/Tile';
import { Icon } from '../../components/Icon';
import { allFound, buildSpotRound, capitalise, fillLine, type SpotTask } from './check';

interface SpotItProps {
  content: Content;
  activity: Activity;
  onProgress: (done: number, total: number) => void;
  onDone: () => void;
}

/** Spot it: recognise expanded noun phrases and the describing words inside them. */
export function SpotIt({ content, activity, onProgress, onDone }: SpotItProps) {
  const { theme, wordClasses, assets } = content;
  const items = content.wordbanks[activity.wordbank].items;
  const round = useMemo(() => buildSpotRound(items, activity.roundSize), [items, activity.roundSize]);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [chosen, setChosen] = useState<number | null>(null);
  const [line, setLine] = useState('');
  const [complete, setComplete] = useState(false);

  const task: SpotTask = round[index];
  const vars = { noun: task.item.noun };
  const prompt = fillLine(task.kind === 'whichMore' ? theme.lines.whichMorePrompt : theme.lines.findPrompt, vars);

  useEffect(() => {
    setFound(new Set());
    setChosen(null);
    setComplete(false);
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
    setLine(said);
    chime();
    speak(said);
  }

  function wonder(hint: string) {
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
      <Picture src={assets[task.item.picture]} alt={task.item.alt} />
      <div className="task">
        <Mascot image={assets[theme.mascot.image]} alt={theme.mascot.alt} line={line} icon={<Icon name="magnifier" />} />

        {task.kind === 'whichMore' ? (
          <div className="choices" role="group" aria-label="Which tells us more?">
            {task.options.map((o, i) => (
              <button
                key={o.text}
                type="button"
                className={`choice${chosen === i && o.tellsMore ? ' is-right' : ''}`}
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
          <div className="phrase-row" role="group" aria-label="Find the describing words">
            {task.words.map((w, i) => {
              const isFound = found.has(i);
              return (
                <Tile
                  key={`${w.text}-${i}`}
                  text={w.text}
                  wordClass={isFound ? w.wordClass : undefined}
                  styles={wordClasses}
                  className={isFound ? 'is-found' : ''}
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
