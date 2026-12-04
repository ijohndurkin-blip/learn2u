import { describe, expect, it } from 'vitest';
import type { WardrobeItem } from '../data/types';
import { REWARDS_KEY, award, buy, canBuy, initialRewards, loadRewards, sanitise, saveRewards, takeOff, wear } from './store';

const items: WardrobeItem[] = [
  { id: 'scarf-red', name: 'red scarf', slot: 'neck', price: 0, scarfColour: '#D9372B', default: true },
  { id: 'scarf-green', name: 'green scarf', slot: 'neck', price: 6, scarfColour: '#2F9E5B' },
  { id: 'santa-hat', name: 'Santa hat', slot: 'head', price: 16, asset: 'outfit-santa-hat.svg' },
];
const [red, green, hat] = items;

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
  };
}

describe('rewards store', () => {
  it('starts with no coins and the free scarf on', () => {
    expect(initialRewards(items)).toEqual({ coins: 0, owned: ['scarf-red'], wearing: { neck: 'scarf-red' } });
  });

  it('awards a fixed number of coins and never takes any away', () => {
    const s = award(initialRewards(items), 2);
    expect(s.coins).toBe(2);
    expect(award(s, -5).coins).toBe(2);
    expect(award(s, 0).coins).toBe(2);
  });

  it('refuses to buy without enough coins, so coins never go below zero', () => {
    const s = award(initialRewards(items), 5);
    expect(canBuy(s, green)).toBe(false);
    expect(buy(s, green)).toBeNull();
  });

  it('buys, puts on, and keeps an outfit for good', () => {
    const s = buy(award(initialRewards(items), 8), green)!;
    expect(s.coins).toBe(2);
    expect(s.owned).toContain('scarf-green');
    expect(s.wearing.neck).toBe('scarf-green');
    expect(buy(award(s, 20), green)).toBeNull(); // never charged twice
    const back = wear(s, red);
    expect(back.wearing.neck).toBe('scarf-red');
    expect(back.owned).toContain('scarf-green');
  });

  it('only wears owned outfits', () => {
    expect(wear(initialRewards(items), hat).wearing.head).toBeUndefined();
  });

  it('takes off a hat but always keeps a scarf on', () => {
    const s = buy(award(initialRewards(items), 16), hat)!;
    expect(s.wearing.head).toBe('santa-hat');
    expect(takeOff(s, 'head').wearing.head).toBeUndefined();
    expect(takeOff(s, 'neck').wearing.neck).toBe('scarf-red');
  });

  it('saves and loads from storage', () => {
    const storage = memoryStorage();
    const s = buy(award(initialRewards(items), 20), hat)!;
    saveRewards(s, storage);
    expect(loadRewards(items, storage)).toEqual(s);
  });

  it('starts fresh from damaged or strange data', () => {
    expect(loadRewards(items, memoryStorage({ [REWARDS_KEY]: '{not json' }))).toEqual(initialRewards(items));
    const odd = sanitise({ coins: -4, owned: ['ghost', 'scarf-green', 7], wearing: { head: 'scarf-green', neck: 'santa-hat' } }, items);
    expect(odd.coins).toBe(0);
    expect(odd.owned).toEqual(['scarf-red', 'scarf-green']);
    expect(odd.wearing).toEqual({ neck: 'scarf-red' });
    expect(sanitise({ coins: 7.9 }, items).coins).toBe(7);
  });

  it('works when storage is unavailable', () => {
    expect(loadRewards(items, undefined)).toEqual(initialRewards(items));
    expect(() => saveRewards(initialRewards(items), undefined)).not.toThrow();
  });
});
