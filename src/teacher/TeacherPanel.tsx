import { useState } from 'react';
import { useCalm } from '../settings/settings';
import { useRewards } from '../rewards/RewardsContext';

/** Teacher settings for this device. Nothing here is stored anywhere but this device. */
export function TeacherPanel({ onClose }: { onClose: () => void }) {
  const { teacherCalm, deviceReducedMotion, setTeacherCalm } = useCalm();
  const rewards = useRewards();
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
