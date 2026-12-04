import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { loadContent } from './data/load';
import type { Content } from './data/types';
import { isMuted, setMuted, speak, unlockAudio } from './audio/speak';
import { playSfx, setSfxCalm } from './audio/sfx';
import { Round } from './activities/nounPhrase/Round';
import { fillLine } from './activities/nounPhrase/check';
import { Mascot } from './components/Mascot';
import { NextStrip, type ActivityStep } from './components/NextStrip';
import { Icon } from './components/Icon';
import { Snowfall } from './components/Snowfall';
import { CoinCounter } from './components/CoinCounter';
import { CoinFlight } from './components/CoinFlight';
import { RoundTally } from './components/RoundTally';
import { Burst } from './components/Burst';
import { Wardrobe } from './wardrobe/Wardrobe';
import { TeacherGate } from './teacher/TeacherGate';
import { CalmProvider, useCalm } from './settings/settings';
import { RewardsProvider, useRewards } from './rewards/RewardsContext';
import { AdaptiveProvider, useAdaptive } from './adaptive/AdaptiveContext';

type Screen =
  | { name: 'start' }
  | { name: 'round'; run: number }
  | { name: 'celebrate'; after: ActivityStep; coins: number };

export function App() {
  const content = useMemo(() => loadContent(), []);
  return (
    <CalmProvider>
      <RewardsProvider content={content}>
        <AdaptiveProvider content={content}>
          <Game content={content} />
        </AdaptiveProvider>
      </RewardsProvider>
    </CalmProvider>
  );
}

function Game({ content }: { content: Content }) {
  const { theme, activities } = content;
  const { calm } = useCalm();
  const rewards = useRewards();
  const adaptive = useAdaptive();

  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [progress, setProgress] = useState<{ done: number; total: number } | undefined>();
  // The type of activity on screen. The game picks it from the level; the child only sees the type, never the level.
  const [step, setStep] = useState<ActivityStep>(() => activityStep(adaptive.level));
  const [muted, setMutedState] = useState(isMuted());
  const [runs, setRuns] = useState(0);
  const [roundCoins, setRoundCoins] = useState(0);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);

  useEffect(() => setSfxCalm(calm), [calm]);

  // Read the welcome aloud. Until the first tap unlocks sound, the line waits and is read then.
  useEffect(() => {
    speak(`${theme.lines.welcome} ${theme.lines.chooseStart}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function activityStep(level: number): ActivityStep {
    return activities.find((a) => a.id === adaptive.levelDef(level).activity)!.step;
  }

  /** Starts a round. A move up that was earned in the last round starts now. */
  function play() {
    unlockAudio();
    setWardrobeOpen(false);
    adaptive.beginRound();
    setRuns((r) => r + 1);
    setProgress(undefined);
    setRoundCoins(0);
    setScreen({ name: 'round', run: runs + 1 });
  }

  function itemComplete(from: Element | null) {
    rewards.earn(content.coinsPerItem, from);
    setRoundCoins((c) => c + content.coinsPerItem);
  }

  function coinsLine(coins: number): string {
    return fillLine(theme.lines.roundCoins, { coins: String(coins), coinName: coins === 1 ? theme.coin.one : theme.coin.many });
  }

  function celebrateLine(after: ActivityStep, coins: number): string {
    return `${after === 'build' ? theme.lines.celebrateBuild : theme.lines.celebrateSpot} ${coinsLine(coins)} ${theme.lines.chooseNext}`;
  }

  function celebrate(after: ActivityStep) {
    setScreen({ name: 'celebrate', after, coins: roundCoins });
    playSfx('fanfare');
    speak(celebrateLine(after, roundCoins));
  }

  function openWardrobe() {
    unlockAudio();
    setWardrobeOpen(true);
  }

  const stripCurrent = screen.name === 'start' ? null : screen.name === 'celebrate' ? 'dance' : 'activity';
  // Before and between rounds the strip shows the type of the next item.
  const stripStep = screen.name === 'round' || screen.name === 'celebrate' ? step : activityStep(adaptive.level);

  const style = {
    '--sky': theme.colours.sky,
    '--sky-light': theme.colours.skyLight,
    '--snow': theme.colours.snow,
    '--panel': theme.colours.panel,
    '--ink': theme.colours.ink,
    '--accent': theme.colours.accent,
  } as CSSProperties;

  const wardrobeChoice = (
    <button type="button" className="big-choice big-choice--wardrobe" onClick={openWardrobe}>
      <Icon name="hanger" size="1.6em" />
      <span>{theme.lines.wardrobeTitle}</span>
    </button>
  );

  return (
    <div className={`app${calm ? ' is-calm' : ''}`} style={style}>
      <Snowfall />
      <header className="topbar">
        <NextStrip activity={stripStep} current={stripCurrent} progress={screen.name === 'round' ? progress : undefined} />
        <CoinCounter coinName={theme.coin} onOpen={openWardrobe} />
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
        <TeacherGate content={content} />
      </header>

      <main>
        {wardrobeOpen && <Wardrobe content={content} onClose={() => setWardrobeOpen(false)} />}

        {/* Hidden, not removed, while the wardrobe is open: the child comes back to the same item. */}
        <div className="screen" hidden={wardrobeOpen}>
          {screen.name === 'start' && (
            <div className="centre">
              <Mascot big line={`${theme.lines.welcome} ${theme.lines.chooseStart}`} />
              <div className="big-choices">
                <button type="button" className="big-choice is-suggested" onClick={play}>
                  <Icon name="blocks" size="1.6em" />
                  <span>{theme.lines.play}</span>
                </button>
                {wardrobeChoice}
              </div>
            </div>
          )}

          {screen.name === 'round' && (
            <Round
              key={screen.run}
              content={content}
              onProgress={(done, total, nextStep) => {
                setProgress({ done, total });
                setStep(nextStep);
              }}
              onItemComplete={itemComplete}
              onDone={celebrate}
            />
          )}

          {screen.name === 'celebrate' && (
            <div className="centre centre--celebrate">
              {!calm && !wardrobeOpen && <Burst colours={theme.confetti} />}
              <Mascot big dancing line={celebrateLine(screen.after, screen.coins)} />
              {screen.coins > 0 && <RoundTally coins={screen.coins} coinName={theme.coin} calm={calm} />}
              <div className="big-choices">
                <button type="button" className="big-choice is-suggested" onClick={play}>
                  <Icon name="blocks" size="1.6em" />
                  <span>{theme.lines.playAgain}</span>
                </button>
                {wardrobeChoice}
              </div>
            </div>
          )}
        </div>
      </main>
      <CoinFlight />
    </div>
  );
}
