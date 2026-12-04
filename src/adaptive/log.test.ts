import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import levelsFile from '../../data/levels.json';
import type { AdaptationConfig, HintLevel } from '../data/types';
import { makeReducer, type Action, type State } from './AdaptiveContext';
import { initialState } from './engine';

const cfg = config.adaptation as AdaptationConfig;
const names = levelsFile.levels.map((l) => l.teacherName);
const reduce = makeReducer({ cfg, levelName: (n) => names[n - 1] });
const run = (start: State, actions: Action[]) => actions.reduce(reduce, start);
const fresh = (level = 1): State => ({ engine: initialState(level), log: [], round: 0 });
const item = (picture: string, level: number, hintStep: HintLevel): Action => ({ type: 'item', picture, level, hintStep });

describe("this session's log (in memory)", () => {
  it('records each item with its picture, level and hint step', () => {
    const s = run(fresh(), [{ type: 'begin' }, item('fox', 1, 0), item('robin', 1, 3)]);
    const rows = s.log.filter((e) => e.kind === 'item');
    expect(rows).toMatchObject([
      { n: 1, picture: 'fox', level: 1, hintStep: 0 },
      { n: 2, picture: 'robin', level: 1, hintStep: 3 },
    ]);
  });

  it('notes the start of each round and the level it started at', () => {
    const s = run(fresh(3), [{ type: 'begin' }, { type: 'begin' }]);
    expect(s.log).toEqual([
      { kind: 'note', text: `Round 1 started at "${names[2]}".` },
      { kind: 'note', text: `Round 2 started at "${names[2]}".` },
    ]);
  });

  it('attaches a planned move up to the item that earned it, and applies it at the start of the next round', () => {
    let s = run(fresh(), [{ type: 'begin' }, item('fox', 1, 0), item('robin', 1, 0), item('lantern', 1, 0)]);
    const last = s.log[s.log.length - 1];
    expect(last).toMatchObject({ kind: 'item', level: 1, change: { kind: 'up-planned' } });
    expect(s.engine.level).toBe(1); // not before the next round
    s = run(s, [{ type: 'begin' }]);
    expect(s.engine.level).toBe(2);
    expect(s.log.slice(-2).map((e) => (e.kind === 'note' ? e.text : ''))).toEqual([`Round 2 started at "${names[1]}".`, `Moved up to "${names[1]}" for this round, as planned.`]);
  });

  it('attaches a move back to the item that caused it, and the next item is at the new level', () => {
    const s = run(fresh(3), [{ type: 'begin' }, item('fox', 3, 2), item('cat', 3, 4)]);
    expect(s.log[s.log.length - 1]).toMatchObject({ kind: 'item', level: 3, change: { kind: 'down', reason: expect.stringContaining('2 pictures in a row needed hint step 2 or more') } });
    expect(s.engine.level).toBe(2);
  });

  it('logs a level the teacher sets', () => {
    const s = run(fresh(), [{ type: 'setLevel', level: 5 }]);
    expect(s.engine.level).toBe(5);
    expect(s.log).toEqual([{ kind: 'note', text: `The teacher set the level to "${names[4]}".` }]);
  });

  it('holds only what the teacher needs: no names, codes or timestamps', () => {
    const s = run(fresh(), [{ type: 'begin' }, item('fox', 1, 0)]);
    const json = JSON.stringify(s.log);
    expect(Object.keys(s.log[1]).sort()).toEqual(['change', 'hintStep', 'kind', 'level', 'n', 'picture']);
    expect(json).not.toMatch(/\d{4}-\d{2}-\d{2}|pupil|child/i);
  });
});
