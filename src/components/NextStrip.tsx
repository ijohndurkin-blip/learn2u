import { Icon, type IconName } from './Icon';

export type StripStep = 'spot' | 'build' | 'dance';
export type ActivityStep = Exclude<StripStep, 'dance'>;

const STEPS: { id: StripStep; label: string; icon: IconName }[] = [
  { id: 'spot', label: 'Spot it', icon: 'magnifier' },
  { id: 'build', label: 'Build it', icon: 'blocks' },
  { id: 'dance', label: 'Dance', icon: 'flag' },
];

interface NextStripProps {
  current: StripStep | null;
  /** Items in the current round, and how many are finished. */
  progress?: { done: number; total: number };
  /** The child can tap an activity to choose it. */
  onChoose?: (step: ActivityStep) => void;
}

/**
 * A predictable "what's next" strip, always in the same place. Activities in it can be tapped to choose them.
 * Dance is the end-of-round marker: a flag at the end of a dotted line, never a button.
 */
export function NextStrip({ current, progress, onChoose }: NextStripProps) {
  return (
    <nav className="next-strip" aria-label="What's next">
      <ol>
        {STEPS.map((s) => {
          const isCurrent = s.id === current;
          const isEnd = s.id === 'dance';
          const showProgress = isCurrent && !!progress;
          // The button's name is its label, plus how far through the round the child is on the current one.
          const name = showProgress ? `${s.label}, ${progress.done} of ${progress.total} done` : s.label;
          const inner = (
            <>
              <Icon name={s.icon} size="1.3em" />
              <span>{s.label}</span>
              {showProgress && (
                <span className="dots" aria-hidden="true">
                  {Array.from({ length: progress.total }, (_, i) => (
                    <span key={i} className={i < progress.done ? 'dot is-done' : 'dot'} />
                  ))}
                </span>
              )}
            </>
          );
          const choosable = !isEnd && onChoose;
          return (
            <li
              key={s.id}
              className={[isCurrent ? 'is-current' : '', choosable ? 'is-choice' : '', isEnd ? 'is-end' : ''].filter(Boolean).join(' ')}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {choosable ? (
                <button
                  type="button"
                  className="next-strip__button"
                  aria-label={name}
                  onClick={() => {
                    if (!isCurrent) onChoose(s.id as ActivityStep);
                  }}
                >
                  {inner}
                </button>
              ) : (
                inner
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
