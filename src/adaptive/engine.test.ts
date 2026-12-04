import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import type { AdaptationConfig, HintLevel } from '../data/types';
import { countsTowardsDown, countsTowardsUp, describeRules, initialState, recordItem, setStartLevel, startRound, type EngineContext, type EngineState } from './engine';

const cfg = config.adaptation as AdaptationConfig;
const ctx: EngineContext = { cfg, levelName: (n) => `L${n}` };

/** Feeds a list of hint steps in, returning the final state and every event. */
function play(start: EngineState, steps: HintLevel[]) {
  let state = start;
  const events = [];
  for (const s of steps) {
    const r = recordItem(state, s, ctx);
    state = r.state;
    if (r.event) events.push(r.event);
  }
  return { state, events };
}

describe('adaptive engine: moving up', () => {
  it('the numbers come from the config', () => {
    expect(cfg).toMatchObject({ upAfterInARow: 3, upMaxHintStep: 0, downAfterInARow: 2, downMinHintStep: 2, minLevel: 1, maxLevel: 5, roundSize: 6 });
  });

  it('3 items in a row at hint step 0 plan a move up, which starts with the next round, not before', () => {
    const { state, events } = play(initialState(1), [0, 0, 0]);
    expect(state.level).toBe(1);
    expect(state.pendingUp).toBe(true);
    expect(events.map((e) => e.kind)).toEqual(['up-planned']);
    const next = startRound(state, ctx);
    expect(next.state).toMatchObject({ level: 2, pendingUp: false });
    expect(next.event).toMatchObject({ kind: 'up', from: 1, to: 2 });
  });

  it('2 items at step 0 are not enough', () => {
    expect(play(initialState(1), [0, 0]).state.pendingUp).toBe(false);
  });

  it('hint step 1 breaks a run of first-time items', () => {
    expect(play(initialState(1), [0, 0, 1, 0, 0]).state.pendingUp).toBe(false);
    expect(play(initialState(1), [0, 0, 1, 0, 0, 0]).state.pendingUp).toBe(true);
  });

  it('items finished at hint step 3 or 4 never count towards moving up', () => {
    for (const step of [3, 4] as HintLevel[]) {
      expect(countsTowardsUp(step, cfg)).toBe(false);
      expect(play(initialState(1), [0, 0, step, 0, 0]).state.pendingUp).toBe(false);
      expect(play(initialState(1), [step, step, step, step]).state.pendingUp).toBe(false);
    }
    expect(countsTowardsUp(0, cfg)).toBe(true);
    expect(countsTowardsUp(1, cfg)).toBe(false);
    expect(countsTowardsUp(2, cfg)).toBe(false);
  });

  it('a second streak in the same round does not stack a second move up', () => {
    const { state, events } = play(initialState(1), [0, 0, 0, 0, 0, 0]);
    expect(events).toHaveLength(1);
    expect(startRound(state, ctx).state.level).toBe(2);
  });

  it('never goes above the top level', () => {
    const { state, events } = play(initialState(5), [0, 0, 0, 0, 0, 0]);
    expect(state.pendingUp).toBe(false);
    expect(events).toEqual([]);
    expect(startRound(state, ctx).state.level).toBe(5);
  });

  it('a run carries over from one round to the next', () => {
    const a = play(initialState(2), [0, 0]).state;
    const b = startRound(a, ctx).state;
    expect(play(b, [0]).state.pendingUp).toBe(true);
  });
});

describe('adaptive engine: moving down', () => {
  it('2 items in a row at hint step 2 or more move down at once', () => {
    const { state, events } = play(initialState(3), [2, 4]);
    expect(state.level).toBe(2);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: 'down', from: 3, to: 2 });
  });

  it('hint step 1 does not count towards moving down, and breaks the run', () => {
    expect(countsTowardsDown(1, cfg)).toBe(false);
    expect(play(initialState(3), [2, 1, 2]).state.level).toBe(3);
    expect(play(initialState(3), [3, 0, 3]).state.level).toBe(3);
  });

  it('hint steps 2, 3 and 4 all count towards moving down', () => {
    for (const step of [2, 3, 4] as HintLevel[]) expect(play(initialState(3), [step, step]).state.level).toBe(2);
  });

  it('never goes below the bottom level', () => {
    const { state, events } = play(initialState(1), [4, 4, 4, 4]);
    expect(state.level).toBe(1);
    expect(events).toEqual([]);
  });

  it('only moves one level at a time, and needs a fresh run for the next one', () => {
    const { state } = play(initialState(4), [2, 2, 2]);
    expect(state.level).toBe(3);
    expect(play(initialState(4), [2, 2, 2, 2]).state.level).toBe(2);
  });

  it('cancels a planned move up', () => {
    const planned = play(initialState(2), [0, 0, 0]).state;
    expect(planned.pendingUp).toBe(true);
    const r = play(planned, [2, 3]);
    expect(r.state).toMatchObject({ level: 1, pendingUp: false });
    expect(r.events[0].reason).toMatch(/cancelled the move up/);
    expect(startRound(r.state, ctx).state.level).toBe(1);
  });

  it('cancels a planned move up even when already at the bottom', () => {
    const planned = play(initialState(1), [0, 0, 0]).state;
    const r = play(planned, [2, 2]);
    expect(r.state).toMatchObject({ level: 1, pendingUp: false });
    expect(r.events[0]).toMatchObject({ kind: 'cancelled' });
  });
});

describe('adaptive engine: the teacher sets a level', () => {
  it('sets the level from the next item and clears runs and a planned move up', () => {
    const planned = play(initialState(1), [0, 0, 0]).state;
    const r = setStartLevel(planned, 4, ctx);
    expect(r.state).toEqual({ level: 4, upRun: 0, downRun: 0, pendingUp: false });
    expect(r.event).toMatchObject({ kind: 'start', to: 4 });
  });

  it('keeps the level inside the bounds', () => {
    expect(setStartLevel(initialState(1), 9, ctx).state.level).toBe(5);
    expect(setStartLevel(initialState(3), 0, ctx).state.level).toBe(1);
  });
});

describe('adaptive engine: explanations are plain words for the teacher', () => {
  it('says what happened and why, using the config numbers', () => {
    const up = play(initialState(1), [0, 0, 0]).events[0].reason;
    expect(up).toBe('Will move up to "L2" at the start of the next round: 3 pictures in a row finished with no hints.');
    const down = play(initialState(3), [2, 2]).events[0].reason;
    expect(down).toBe('Moved back to "L2": 2 pictures in a row needed hint step 2 or more.');
    expect(describeRules(cfg).join(' ')).toMatch(/after 3 pictures in a row finished with no hints/);
    expect(describeRules(cfg).join(' ')).toMatch(/hint step 1 or more never counts towards moving up/);
  });
});
