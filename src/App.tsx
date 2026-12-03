import { useMemo, useState, type CSSProperties } from 'react';
import { loadContent } from './data/load';
import { isMuted, setMuted, speak, unlockAudio } from './audio/speak';
import { SpotIt } from './activities/nounPhrase/SpotIt';
import { BuildIt } from './activities/nounPhrase/BuildIt';
import { Mascot } from './components/Mascot';
import { NextStrip, type StripStep } from './components/NextStrip';
import { Icon } from './components/Icon';

type Screen =
  | { name: 'start' }
  | { name: 'spot' | 'build'; run: number }
  | { name: 'celebrate'; after: 'spot' | 'build' };

export function App() {
  const content = useMemo(() => loadContent(), []);
  const { theme, activities, assets } = content;
  const spotActivity = activities.find((a) => a.step === 'spot')!;
  const buildActivity = activities.find((a) => a.step === 'build')!;

  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [progress, setProgress] = useState<{ done: number; total: number } | undefined>();
  const [muted, setMutedState] = useState(isMuted());
  const [runs, setRuns] = useState(0);

  function go(step: 'spot' | 'build') {
    unlockAudio();
    setRuns((r) => r + 1);
    setProgress(undefined);
    setScreen({ name: step, run: runs + 1 });
  }

  function celebrate(after: 'spot' | 'build') {
    setScreen({ name: 'celebrate', after });
    speak(`${after === 'build' ? theme.lines.celebrateBuild : theme.lines.celebrateSpot} ${theme.lines.chooseNext}`);
  }

  const strip: StripStep | null =
    screen.name === 'start' ? null : screen.name === 'celebrate' ? 'dance' : screen.name;

  const style = {
    '--sky': theme.colours.sky,
    '--sky-light': theme.colours.skyLight,
    '--snow': theme.colours.snow,
    '--panel': theme.colours.panel,
    '--ink': theme.colours.ink,
    '--accent': theme.colours.accent,
  } as CSSProperties;

  return (
    <div className="app" style={style}>
      <header className="topbar">
        <NextStrip current={strip} progress={screen.name === 'spot' || screen.name === 'build' ? progress : undefined} />
        <button
          type="button"
          className="mute-button"
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
        >
          <Icon name={muted ? 'speakerOff' : 'speaker'} size="1.6em" />
        </button>
      </header>

      <main>
        {screen.name === 'start' && (
          <div className="centre">
            <Mascot big image={assets[theme.mascot.image]} alt={theme.mascot.alt} line={`${theme.lines.welcome} ${theme.lines.chooseStart}`} />
            <div className="big-choices">
              <button type="button" className="big-choice is-suggested" onClick={() => go('spot')}>
                <Icon name="magnifier" size="1.6em" />
                <span>{spotActivity.title}</span>
              </button>
              <button type="button" className="big-choice" onClick={() => go('build')}>
                <Icon name="blocks" size="1.6em" />
                <span>{buildActivity.title}</span>
              </button>
            </div>
          </div>
        )}

        {screen.name === 'spot' && (
          <SpotIt
            key={screen.run}
            content={content}
            activity={spotActivity}
            onProgress={(done, total) => setProgress({ done, total })}
            onDone={() => celebrate('spot')}
          />
        )}

        {screen.name === 'build' && (
          <BuildIt
            key={screen.run}
            content={content}
            activity={buildActivity}
            onProgress={(done, total) => setProgress({ done, total })}
            onDone={() => celebrate('build')}
          />
        )}

        {screen.name === 'celebrate' && (
          <div className="centre">
            <Mascot
              big
              dancing
              image={assets[theme.mascot.image]}
              alt={theme.mascot.alt}
              line={`${screen.after === 'build' ? theme.lines.celebrateBuild : theme.lines.celebrateSpot} ${theme.lines.chooseNext}`}
            />
            <div className="big-choices">
              {screen.after === 'spot' ? (
                <>
                  <button type="button" className="big-choice is-suggested" onClick={() => go('build')}>
                    <Icon name="blocks" size="1.6em" />
                    <span>{buildActivity.title}</span>
                  </button>
                  <button type="button" className="big-choice" onClick={() => go('spot')}>
                    <Icon name="magnifier" size="1.6em" />
                    <span>{spotActivity.title} again</span>
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="big-choice is-suggested" onClick={() => go('build')}>
                    <Icon name="blocks" size="1.6em" />
                    <span>{buildActivity.title} again</span>
                  </button>
                  <button type="button" className="big-choice" onClick={() => go('spot')}>
                    <Icon name="magnifier" size="1.6em" />
                    <span>{spotActivity.title}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
