import type { HintLevel } from '../../data/types';

/**
 * How far up the hint ladder each item took, kept in memory only. Nothing is stored:
 * it is gone when the page reloads, and holds no pupil names or codes. A later adaptive
 * engine can read it with getHintRecords() / highestHintLevel().
 */
export interface HintRecord {
  activity: 'spot' | 'build';
  itemId: string;
  taskKind: string;
  /** 0 = no hint needed; 1-4 = the highest rung reached. */
  highestLevel: HintLevel;
  /** True once the child finished the item. */
  completed: boolean;
}

const records: HintRecord[] = [];

/** Start a record for a visit to an item. Starting the same unfinished item again reuses its record. */
export function startHintRecord(activity: HintRecord['activity'], itemId: string, taskKind: string): HintRecord {
  const last = records[records.length - 1];
  if (last && !last.completed && last.activity === activity && last.itemId === itemId && last.taskKind === taskKind) {
    return last;
  }
  const record: HintRecord = { activity, itemId, taskKind, highestLevel: 0, completed: false };
  records.push(record);
  return record;
}

export function recordHintLevel(record: HintRecord, level: HintLevel): void {
  if (level > record.highestLevel) record.highestLevel = level;
}

export function completeHintRecord(record: HintRecord): void {
  record.completed = true;
}

export function getHintRecords(): readonly Readonly<HintRecord>[] {
  return records.map((r) => ({ ...r }));
}

/** The highest rung reached on this item in any visit this session. */
export function highestHintLevel(itemId: string): HintLevel {
  return records.filter((r) => r.itemId === itemId).reduce<HintLevel>((m, r) => (r.highestLevel > m ? r.highestLevel : m), 0);
}

export function clearHintRecords(): void {
  records.length = 0;
}
