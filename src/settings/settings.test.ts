import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, saveSettings, SETTINGS_KEY, validStartLevel } from './settings';

function fakeStorage(initial?: string) {
  const store = new Map<string, string>();
  if (initial !== undefined) store.set(SETTINGS_KEY, initial);
  vi.stubGlobal('window', {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  });
  return store;
}

afterEach(() => vi.unstubAllGlobals());

describe('teacher settings on the device', () => {
  it('starts at level 1 with calm mode off', () => {
    fakeStorage();
    expect(loadSettings()).toEqual({ calm: false, startLevel: 1 });
  });

  it('only accepts a whole-number start level inside the levels', () => {
    expect([1, 3, 5].map(validStartLevel)).toEqual([1, 3, 5]);
    expect([0, 6, 2.5, '3', null, undefined, NaN].map(validStartLevel)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    fakeStorage(JSON.stringify({ calm: true, startLevel: 9 }));
    expect(loadSettings()).toEqual({ calm: true, startLevel: 1 });
  });

  it('saving one setting keeps the other', () => {
    const store = fakeStorage();
    saveSettings({ startLevel: 4 });
    saveSettings({ calm: true });
    expect(JSON.parse(store.get(SETTINGS_KEY)!)).toEqual({ calm: true, startLevel: 4 });
    saveSettings({ startLevel: 2 });
    expect(loadSettings()).toEqual({ calm: true, startLevel: 2 });
  });

  it('saves only the two settings: no pupil data, no diagnoses, no progress', () => {
    const store = fakeStorage();
    saveSettings({ startLevel: 3 });
    expect(Object.keys(JSON.parse(store.get(SETTINGS_KEY)!)).sort()).toEqual(['calm', 'startLevel']);
  });
});
