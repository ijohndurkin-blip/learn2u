import type { OutfitSlot, WardrobeItem } from '../data/types';

/**
 * Snowflake coins and Pip's outfits, kept on this device only (localStorage).
 * Coins only ever go up, except when the child chooses to buy something.
 * Nothing is random, nothing decays, and bought outfits are kept for good.
 */
export interface RewardsState {
  coins: number;
  owned: string[];
  wearing: Partial<Record<OutfitSlot, string>>;
}

export const REWARDS_KEY = 'learn2u.rewards.v1';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultItem(items: WardrobeItem[]): WardrobeItem | undefined {
  return items.find((w) => w.default);
}

export function initialRewards(items: WardrobeItem[]): RewardsState {
  const d = defaultItem(items);
  return { coins: 0, owned: d ? [d.id] : [], wearing: d ? { [d.slot]: d.id } : {} };
}

/** Keeps only what makes sense for this theme's wardrobe, so old or damaged data can never break the game. */
export function sanitise(raw: unknown, items: WardrobeItem[]): RewardsState {
  const fresh = initialRewards(items);
  if (!raw || typeof raw !== 'object') return fresh;
  const r = raw as Partial<RewardsState>;
  const coins = typeof r.coins === 'number' && Number.isFinite(r.coins) && r.coins > 0 ? Math.floor(r.coins) : 0;
  const known = new Map(items.map((w) => [w.id, w]));
  const owned = new Set(fresh.owned);
  if (Array.isArray(r.owned)) for (const id of r.owned) if (typeof id === 'string' && known.has(id)) owned.add(id);
  const wearing: RewardsState['wearing'] = { ...fresh.wearing };
  if (r.wearing && typeof r.wearing === 'object') {
    for (const [slot, id] of Object.entries(r.wearing)) {
      const item = typeof id === 'string' ? known.get(id) : undefined;
      if (item && item.slot === slot && owned.has(item.id)) wearing[item.slot] = item.id;
    }
  }
  return { coins, owned: [...owned], wearing };
}

export function loadRewards(items: WardrobeItem[], storage: Storage | undefined = safeStorage()): RewardsState {
  try {
    const text = storage?.getItem(REWARDS_KEY);
    return sanitise(text ? JSON.parse(text) : null, items);
  } catch {
    return initialRewards(items);
  }
}

export function saveRewards(state: RewardsState, storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.setItem(REWARDS_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the game still works, coins just won't be remembered.
  }
}

/** Adds a fixed number of coins. Never takes any away. */
export function award(state: RewardsState, coins: number): RewardsState {
  if (!Number.isFinite(coins) || coins <= 0) return state;
  return { ...state, coins: state.coins + Math.floor(coins) };
}

export function canBuy(state: RewardsState, item: WardrobeItem): boolean {
  return !state.owned.includes(item.id) && state.coins >= item.price;
}

/** Buys an outfit and puts it on. Returns null if it is already owned or there are not enough coins yet. */
export function buy(state: RewardsState, item: WardrobeItem): RewardsState | null {
  if (!canBuy(state, item)) return null;
  return wear({ ...state, coins: state.coins - item.price, owned: [...state.owned, item.id] }, item);
}

/** Puts on an owned outfit, replacing whatever was in that slot. */
export function wear(state: RewardsState, item: WardrobeItem): RewardsState {
  if (!state.owned.includes(item.id)) return state;
  return { ...state, wearing: { ...state.wearing, [item.slot]: item.id } };
}

/** Takes off a hat or glasses. Pip always keeps a scarf on: scarves are swapped, not taken off. */
export function takeOff(state: RewardsState, slot: OutfitSlot): RewardsState {
  if (slot === 'neck' || !state.wearing[slot]) return state;
  const wearing = { ...state.wearing };
  delete wearing[slot];
  return { ...state, wearing };
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}
