import { useState } from 'react';
import { useCalm } from '../settings/settings';
import { useRewards } from '../rewards/RewardsContext';
import { useAdaptive, type LogEntry } from '../adaptive/AdaptiveContext';
import { describeRules } from '../adaptive/engine';
import type { AdaptationConfig, Content, LevelDef } from '../data/types';

/** The teacher's view of describing words: the start level, where the game is now, and this session's log. */
function DescribingWordsSettings({ levels, cfg }: { levels: LevelDef[]; cfg: AdaptationConfig }) {
  const adaptive = useAdaptive();
  const current = levels[adaptive.level - 1];
  const rows = adaptive.log;
  return (
    <div className="setting setting--column" aria-labelledby="dw-title">
      <p className="setting__name" id="dw-title">
        Describing words: levels
      </p>
      <p className="setting__help">
        The game picks the next activity from the level. Pupils never see a level, a level number or a message about moving up or back: they only see the next activity.
      </p>

      <fieldset className="level-options">
        <legend className="setting__name setting__name--small">Start level (kept on this device)</legend>
        {levels.map((l) => (
          <label key={l.level} className="level-option">
            <input type="radio" name="start-level" checked={adaptive.startLevel === l.level} onChange={() => adaptive.setStartLevel(l.level)} />
            <span>
              <strong>
                Level {l.level}: {l.teacherName}
              </strong>
              <span className="setting__help">{l.teacherHelp}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="level-now" role="status">
        <strong>Now at level {adaptive.level}:</strong> {current.teacherName}.
        {adaptive.pendingUp && ' Moving up one level at the start of the next round.'}
      </p>
      <ul className="level-rules">
        {describeRules(cfg).map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>

      <p className="setting__name setting__name--small" id="log-title">
        This session
      </p>
      {rows.length === 0 ? (
        <p className="setting__help">Nothing yet. The log fills in as pupils play.</p>
      ) : (
        <div className="log-wrap">
          <table className="session-log" aria-labelledby="log-title">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Picture</th>
                <th scope="col">Level</th>
                <th scope="col">Hint step reached</th>
                <th scope="col">Change and why</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <LogRow key={i} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="setting__help">
        Kept in memory only. It is cleared when the page reloads, and it holds no pupil names or codes. Hint step 0 means no hint was needed; 4 means the glowing one was needed.
      </p>
    </div>
  );
}

function LogRow({ row }: { row: LogEntry }) {
  if (row.kind === 'note') {
    return (
      <tr className="session-log__note">
        <td colSpan={5}>{row.text}</td>
      </tr>
    );
  }
  return (
    <tr>
      <td>{row.n}</td>
      <td>{row.picture}</td>
      <td>{row.level}</td>
      <td>{row.hintStep}</td>
      <td>{row.change?.reason ?? 'No change'}</td>
    </tr>
  );
}

/** Teacher settings for this device. Nothing here is stored anywhere but this device. */
export function TeacherPanel({ content, onClose }: { content: Content; onClose: () => void }) {
  const { teacherCalm, deviceReducedMotion, setTeacherCalm } = useCalm();
  const rewards = useRewards();
  const { levels, adaptation } = content;
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  return (
    <div className="teacher-overlay">
      <div className="teacher-dialog teacher-panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <h2 id="panel-title">Teacher settings</h2>

        <div className="setting">
          <div>
            <p className="setting__name" id="calm-label">
              Calm mode
            </p>
            <p className="setting__help">
              Less movement, no confetti, and quieter, fewer sound effects. Read-aloud stays on.
            </p>
            {deviceReducedMotion && (
              <p className="setting__help">This device asks for reduced motion, so calm mode is already on.</p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={teacherCalm}
            aria-labelledby="calm-label"
            className="switch"
            onClick={() => setTeacherCalm(!teacherCalm)}
          >
            <span className="switch__knob" />
            <span className="switch__text">{teacherCalm ? 'On' : 'Off'}</span>
          </button>
        </div>

        <DescribingWordsSettings levels={levels} cfg={adaptation} />

        <div className="setting setting--column">
          <p className="setting__name">Coins and outfits</p>
          <p className="setting__help">
            Snowflakes and Pip&apos;s outfits are kept on this device only. They only go down when a pupil chooses to buy an outfit.
          </p>
          {resetDone ? (
            <p className="setting__help" role="status">
              Coins and outfits have been reset on this device.
            </p>
          ) : confirmReset ? (
            <div className="reset-confirm" role="alertdialog" aria-labelledby="reset-q">
              <p id="reset-q">This removes all snowflakes and outfits on this device. It cannot be undone.</p>
              <div className="reset-confirm__buttons">
                <button
                  type="button"
                  className="teacher-danger"
                  onClick={() => {
                    rewards.reset();
                    setConfirmReset(false);
                    setResetDone(true);
                  }}
                >
                  Reset
                </button>
                <button type="button" className="teacher-primary" onClick={() => setConfirmReset(false)}>
                  Keep them
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="teacher-secondary" onClick={() => setConfirmReset(true)}>
              Reset coins and outfits on this device
            </button>
          )}
        </div>

        <button type="button" className="teacher-primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
