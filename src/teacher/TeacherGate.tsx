import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../components/Icon';
import { makeQuestion, type GateQuestion } from './question';
import { TeacherPanel } from './TeacherPanel';
import type { Content } from '../data/types';

const HOLD_MS = 3000;

/**
 * The way into teacher settings, kept out of pupils' way: hold the gear for 3 seconds,
 * then answer a times-table question from the 6 to 9 times tables.
 */
export function TeacherGate({ content }: { content: Content }) {
  const [holding, setHolding] = useState(false);
  const [stage, setStage] = useState<'closed' | 'question' | 'panel'>('closed');
  const timer = useRef<number | undefined>(undefined);

  function start() {
    if (timer.current !== undefined) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      setStage('question');
    }, HOLD_MS);
  }

  function stop() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  }

  useEffect(() => stop, []);

  const keyHold = (e: KeyboardEvent) => e.key === 'Enter' || e.key === ' ';

  return (
    <>
      <button
        type="button"
        className={`gear-button${holding ? ' is-holding' : ''}`}
        aria-label="Teacher settings: press and hold"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (keyHold(e)) {
            e.preventDefault();
            if (!e.repeat) start();
          }
        }}
        onKeyUp={(e) => keyHold(e) && stop()}
        onClick={(e) => e.preventDefault()}
      >
        <svg className="gear-ring" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="17" pathLength={100} />
        </svg>
        <Icon name="gear" size="1.3em" />
      </button>
      {stage === 'question' && <GateQuestionDialog onPass={() => setStage('panel')} onCancel={() => setStage('closed')} />}
      {stage === 'panel' && <TeacherPanel content={content} onClose={() => setStage('closed')} />}
    </>
  );
}

function GateQuestionDialog({ onPass, onCancel }: { onPass: () => void; onCancel: () => void }) {
  const [q, setQ] = useState<GateQuestion>(() => makeQuestion());
  const [typed, setTyped] = useState('');
  const [again, setAgain] = useState(false);

  function check() {
    if (Number(typed) === q.answer) {
      onPass();
      return;
    }
    setQ(makeQuestion(Math.random, q));
    setTyped('');
    setAgain(true);
  }

  return (
    <div className="teacher-overlay">
      <div className="teacher-dialog" role="dialog" aria-modal="true" aria-labelledby="gate-title">
        <h2 id="gate-title">Teacher check</h2>
        <p className="gate-question">
          What is {q.a} × {q.b}?
        </p>
        <p className="gate-typed" aria-live="polite">
          {typed || ' '}
        </p>
        {again && <p className="gate-note">Here is another one.</p>}
        <div className="numpad" role="group" aria-label="Number pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => setTyped((t) => (t + d).slice(0, 3))}>
              {d}
            </button>
          ))}
          <button type="button" aria-label="Delete" onClick={() => setTyped((t) => t.slice(0, -1))}>
            ⌫
          </button>
          <button type="button" onClick={() => setTyped((t) => (t + '0').slice(0, 3))}>
            0
          </button>
          <button type="button" className="numpad__ok" disabled={!typed} onClick={check}>
            OK
          </button>
        </div>
        <button type="button" className="teacher-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
