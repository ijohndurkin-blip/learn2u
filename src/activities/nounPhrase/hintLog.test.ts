import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearHintRecords,
  completeHintRecord,
  getHintRecords,
  highestHintLevel,
  recordHintLevel,
  startHintRecord,
} from './hintLog';

afterEach(() => clearHintRecords());

describe('hint log (in memory)', () => {
  it('keeps the highest rung reached, never lowering it', () => {
    const r = startHintRecord('build', 'fox', 'build');
    recordHintLevel(r, 2);
    recordHintLevel(r, 1);
    recordHintLevel(r, 4);
    expect(r.highestLevel).toBe(4);
    expect(highestHintLevel('fox')).toBe(4);
  });

  it('an item finished with no hints is recorded as 0', () => {
    const r = startHintRecord('spot', 'robin', 'find');
    completeHintRecord(r);
    expect(getHintRecords()).toEqual([{ activity: 'spot', itemId: 'robin', taskKind: 'find', highestLevel: 0, completed: true }]);
    expect(highestHintLevel('robin')).toBe(0);
  });

  it('starting the same unfinished item again reuses its record, but a finished one starts fresh', () => {
    const a = startHintRecord('spot', 'fox', 'find');
    expect(startHintRecord('spot', 'fox', 'find')).toBe(a);
    completeHintRecord(a);
    expect(startHintRecord('spot', 'fox', 'find')).not.toBe(a);
    expect(getHintRecords()).toHaveLength(2);
  });

  it('never writes to storage', () => {
    const set = vi.fn();
    vi.stubGlobal('localStorage', { setItem: set, getItem: vi.fn(), removeItem: vi.fn() });
    recordHintLevel(startHintRecord('build', 'fox', 'build'), 3);
    expect(set).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
