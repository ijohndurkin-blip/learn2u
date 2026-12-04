import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { Content, HintLevel, LevelDef } from '../data/types';
import { loadSettings, saveSettings } from '../settings/settings';
import {
  initialState,
  recordItem as recordItemRule,
  setStartLevel as setStartLevelRule,
  startRound as startRoundRule,
  type EngineContext,
  type EngineState,
  type LevelEvent,
  type LevelEventKind,
} from './engine';

/** One row of this session's log, for the teacher. */
export type LogEntry =
  | {
      kind: 'item';
      /** Position in the session, from 1. */
      n: number;
      /** The picture, by its noun. */
      picture: string;
      level: number;
      /** The highest hint step reached on the item (0 = none). */
      hintStep: HintLevel;
      change?: { kind: LevelEventKind; reason: string };
    }
  | { kind: 'note'; text: string };

export interface State {
  engine: EngineState;
  log: LogEntry[];
  round: number;
}

export type Action =
  | { type: 'begin' }
  | { type: 'item'; picture: string; level: number; hintStep: HintLevel }
  | { type: 'setLevel'; level: number };

export function makeReducer(ctx: EngineContext) {
  const noteFor = (e: LevelEvent): LogEntry => ({ kind: 'note', text: e.reason });
  return function reducer(state: State, action: Action): State {
    switch (action.type) {
      case 'begin': {
        const r = startRoundRule(state.engine, ctx);
        const round = state.round + 1;
        const text = `Round ${round} started at "${ctx.levelName(r.state.level)}".`;
        const log = [...state.log, { kind: 'note', text } as LogEntry];
        if (r.event) log.push(noteFor(r.event));
        return { engine: r.state, log, round };
      }
      case 'item': {
        const r = recordItemRule(state.engine, action.hintStep, ctx);
        const n = state.log.filter((e) => e.kind === 'item').length + 1;
        const entry: LogEntry = {
          kind: 'item',
          n,
          picture: action.picture,
          level: action.level,
          hintStep: action.hintStep,
          change: r.event && { kind: r.event.kind, reason: r.event.reason },
        };
        return { ...state, engine: r.state, log: [...state.log, entry] };
      }
      case 'setLevel': {
        const r = setStartLevelRule(state.engine, action.level, ctx);
        return { ...state, engine: r.state, log: [...state.log, noteFor(r.event!)] };
      }
    }
  };
}

interface AdaptiveValue {
  /** The level for the next item. Teachers see it; children never do. */
  level: number;
  levelDef: (level: number) => LevelDef;
  /** A move up has been earned and starts with the next round. */
  pendingUp: boolean;
  /** This session's log, in memory only: gone when the page reloads. */
  log: readonly LogEntry[];
  /** The start level the teacher chose, kept on this device. */
  startLevel: number;
  setStartLevel: (level: number) => void;
  /** A round is starting: applies a move up that was earned in the last one. */
  beginRound: () => void;
  /** An item was finished at this level, at this (highest) hint step. */
  recordItem: (picture: string, level: number, hintStep: HintLevel) => void;
}

const AdaptiveContext = createContext<AdaptiveValue | null>(null);

/**
 * Holds the level and the session log for describing words. Both live in memory only: nothing about how a
 * child got on is written anywhere. Only the teacher's chosen start level is saved on the device, with calm mode.
 * There is no pupil identity yet, so the engine adapts to whoever is playing.
 */
export function AdaptiveProvider({ content, children }: { content: Content; children: ReactNode }) {
  const ctx = useMemo<EngineContext>(
    () => ({ cfg: content.adaptation, levelName: (n) => content.levels[n - 1]?.teacherName ?? `Level ${n}` }),
    [content],
  );
  const reducer = useMemo(() => makeReducer(ctx), [ctx]);
  const [state, dispatch] = useReducer(reducer, undefined, (): State => ({
    engine: initialState(loadSettings().startLevel),
    log: [],
    round: 0,
  }));
  const [startLevel, setStartLevelState] = useReducer((_: number, n: number) => n, loadSettings().startLevel);

  const setStartLevel = useCallback(
    (level: number) => {
      saveSettings({ startLevel: level });
      setStartLevelState(level);
      dispatch({ type: 'setLevel', level });
    },
    [dispatch],
  );

  const value: AdaptiveValue = {
    level: state.engine.level,
    levelDef: (n) => content.levels[n - 1],
    pendingUp: state.engine.pendingUp,
    log: state.log,
    startLevel,
    setStartLevel,
    beginRound: () => dispatch({ type: 'begin' }),
    recordItem: (picture, level, hintStep) => dispatch({ type: 'item', picture, level, hintStep }),
  };
  return <AdaptiveContext.Provider value={value}>{children}</AdaptiveContext.Provider>;
}

export function useAdaptive(): AdaptiveValue {
  const v = useContext(AdaptiveContext);
  if (!v) throw new Error('useAdaptive needs an AdaptiveProvider.');
  return v;
}
