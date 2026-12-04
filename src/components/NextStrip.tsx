import { Icon, type IconName } from './Icon';

export type ActivityStep = 'spot' | 'build';
export type StripCurrent = 'activity' | 'dance';

const ACTIVITIES: Record<ActivityStep, { label: string; icon: IconName }> = {
  spot: { label: 'Spot it', icon: 'magnifier' },
  build: { label: 'Build it', icon: 'blocks' },
};

interface NextStripProps {
  /** The type of activity the next item is (the game picks it; the child does not choose it). */
  activity: ActivityStep;
  /** Which part of the strip we are at. Null before a round starts. */
  current: StripCurrent | null;
  /** Items in the current round, and how many are finished. */
  progress?: { done: number; total: number };
}

/**
 * A predictable "what's next" strip, always in the same place: the type of activity, then a flag at the end.
 * Nothing in it can be pressed. It never shows a level number, only what the child is doing now.
 * Dance is the end-of-round marker: a flag at the end of a dotted line.
 */
export function NextStrip({ activity, current, progress }: NextStripProps) {
  const a = ACTIVITIES[activity];
  const inRound = current === 'activity';
  const showProgress = inRound && !!progress;
  return (
    <nav className="next-strip" aria-label="What's next">
      <ol>
        <li className={inRound ? 'is-current' : undefined} aria-current={inRound ? 'step' : undefined}>
          <Icon name={a.icon} size="1.3em" />
          <span>{a.label}</span>
          {showProgress && (
            <>
              <span className="dots" aria-hidden="true">
                {Array.from({ length: progress.total }, (_, i) => (
                  <span key={i} className={i < progress.done ? 'dot is-done' : 'dot'} />
                ))}
              </span>
              <span className="visually-hidden">{`, ${progress.done} of ${progress.total} done`}</span>
            </>
          )}
        </li>
        <li className={[current === 'dance' ? 'is-current' : '', 'is-end'].filter(Boolean).join(' ')} aria-current={current === 'dance' ? 'step' : undefined}>
          <Icon name="flag" size="1.3em" />
          <span>Dance</span>
        </li>
      </ol>
    </nav>
  );
}
