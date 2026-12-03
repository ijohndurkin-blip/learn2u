import { Icon, type IconName } from './Icon';

export type StripStep = 'spot' | 'build' | 'dance';

const STEPS: { id: StripStep; label: string; icon: IconName }[] = [
  { id: 'spot', label: 'Spot it', icon: 'magnifier' },
  { id: 'build', label: 'Build it', icon: 'blocks' },
  { id: 'dance', label: 'Dance', icon: 'dance' },
];

interface NextStripProps {
  current: StripStep | null;
  /** Items in the current round, and how many are finished. */
  progress?: { done: number; total: number };
}

/** A predictable "what's next" strip, always in the same place. */
export function NextStrip({ current, progress }: NextStripProps) {
  return (
    <nav className="next-strip" aria-label="What's next">
      <ol>
        {STEPS.map((s) => (
          <li key={s.id} className={s.id === current ? 'is-current' : ''} aria-current={s.id === current ? 'step' : undefined}>
            <Icon name={s.icon} size="1.3em" />
            <span>{s.label}</span>
            {s.id === current && progress && (
              <span className="dots" aria-label={`${progress.done} of ${progress.total} done`}>
                {Array.from({ length: progress.total }, (_, i) => (
                  <span key={i} className={i < progress.done ? 'dot is-done' : 'dot'} />
                ))}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
