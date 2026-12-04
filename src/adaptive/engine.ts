import type { AdaptationConfig, HintLevel } from '../data/types';

/**
 * The rules-based, in-memory adaptive engine for describing words. Pure functions: no storage, no pupil identity.
 * Everything it decides can be explained in plain words, and the numbers come from data/config.json.
 *
 *  - Up: `upAfterInARow` items in a row finished with a hint step of `upMaxHintStep` or less (0 = first time).
 *    Earned during a round, applied at the start of the next round. Hint steps 3 and 4 can never count.
 *  - Down: `downAfterInARow` items in a row that needed a hint step of `downMinHintStep` or more.
 *    Applied at once, so the next item uses it. It also cancels a move up that was waiting.
 *  - One level at a time, never below `minLevel` or above `maxLevel`.
 */
export interface EngineState {
  level: number;
  /** Items in a row finished with no (or few enough) hints. */
  upRun: number;
  /** Items in a row that needed a lot of help. */
  downRun: number;
  /** A move up was earned and will be applied when the next round starts. */
  pendingUp: boolean;
}

export type LevelEventKind = 'start' | 'up-planned' | 'up' | 'down' | 'cancelled';

/** A change (or planned change) to the level, with the reason in plain words for the teacher. */
export interface LevelEvent {
  kind: LevelEventKind;
  from: number;
  to: number;
  reason: string;
}

export interface EngineContext {
  cfg: AdaptationConfig;
  /** The teacher-facing name of a level. */
  levelName: (level: number) => string;
}

export function initialState(level: number): EngineState {
  return { level, upRun: 0, downRun: 0, pendingUp: false };
}

const clamp = (n: number, cfg: AdaptationConfig) => Math.min(cfg.maxLevel, Math.max(cfg.minLevel, n));

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Does an item that took this hint step count towards moving up? Steps above `upMaxHintStep` never do. */
export function countsTowardsUp(hintStep: HintLevel, cfg: AdaptationConfig): boolean {
  return hintStep <= cfg.upMaxHintStep;
}

/** Does an item that took this hint step count towards moving down? */
export function countsTowardsDown(hintStep: HintLevel, cfg: AdaptationConfig): boolean {
  return hintStep >= cfg.downMinHintStep;
}

/** An item was finished at this (highest) hint step. */
export function recordItem(
  state: EngineState,
  hintStep: HintLevel,
  ctx: EngineContext,
): { state: EngineState; event?: LevelEvent } {
  const { cfg } = ctx;
  let upRun = countsTowardsUp(hintStep, cfg) ? state.upRun + 1 : 0;
  let downRun = countsTowardsDown(hintStep, cfg) ? state.downRun + 1 : 0;
  let { level, pendingUp } = state;
  let event: LevelEvent | undefined;

  if (downRun >= cfg.downAfterInARow) {
    const to = clamp(level - 1, cfg);
    const why = `${cfg.downAfterInARow} pictures in a row needed hint step ${cfg.downMinHintStep} or more.`;
    if (to < level) {
      const cancelled = pendingUp ? ' This also cancelled the move up that was planned for the next round.' : '';
      event = { kind: 'down', from: level, to, reason: `Moved back to "${ctx.levelName(to)}": ${why}${cancelled}` };
      level = to;
    } else if (pendingUp) {
      event = {
        kind: 'cancelled',
        from: level,
        to: level,
        reason: `Cancelled the move up that was planned for the next round: ${why}`,
      };
    }
    pendingUp = false;
    downRun = 0;
    upRun = 0;
  } else if (upRun >= cfg.upAfterInARow) {
    if (!pendingUp && level < cfg.maxLevel) {
      pendingUp = true;
      event = {
        kind: 'up-planned',
        from: level,
        to: level + 1,
        reason: `Will move up to "${ctx.levelName(level + 1)}" at the start of the next round: ${cfg.upAfterInARow} pictures in a row finished with no hints.`,
      };
    }
    upRun = 0;
    downRun = 0;
  }
  return { state: { level, upRun, downRun, pendingUp }, event };
}

/** A new round is starting: apply a move up that was earned in the last one. */
export function startRound(state: EngineState, ctx: EngineContext): { state: EngineState; event?: LevelEvent } {
  if (!state.pendingUp) return { state };
  const to = clamp(state.level + 1, ctx.cfg);
  const event: LevelEvent | undefined =
    to > state.level
      ? { kind: 'up', from: state.level, to, reason: `Moved up to "${ctx.levelName(to)}" for this round, as planned.` }
      : undefined;
  return { state: { level: to, upRun: 0, downRun: 0, pendingUp: false }, event };
}

/** The teacher chose a start level. It applies from the next item, and any run or planned move is cleared. */
export function setStartLevel(state: EngineState, level: number, ctx: EngineContext): { state: EngineState; event?: LevelEvent } {
  const to = clamp(level, ctx.cfg);
  const event: LevelEvent = {
    kind: 'start',
    from: state.level,
    to,
    reason: `The teacher set the level to "${ctx.levelName(to)}".`,
  };
  return { state: initialState(to), event };
}

/** Plain-words summary of the rules, for the teacher panel. Built from the config, so it can never drift from it. */
export function describeRules(cfg: AdaptationConfig): string[] {
  const up = cfg.upMaxHintStep === 0 ? 'with no hints' : `needing hint step ${cfg.upMaxHintStep} or less`;
  return [
    `Moves up one level after ${cfg.upAfterInARow} ${plural(cfg.upAfterInARow, 'picture', 'pictures')} in a row finished ${up}. It starts at the beginning of the next round. Finishing at hint step ${cfg.upMaxHintStep + 1} or more never counts towards moving up.`,
    `Moves back one level after ${cfg.downAfterInARow} pictures in a row that needed hint step ${cfg.downMinHintStep} or more. It starts with the next picture.`,
  ];
}
