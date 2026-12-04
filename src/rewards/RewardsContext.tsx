import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Content, OutfitSlot, WardrobeItem } from '../data/types';
import { playSfx } from '../audio/sfx';
import { useCalm } from '../settings/settings';
import * as store from './store';

export interface Flight {
  id: number;
  kind: 'earn' | 'spend';
  from: { x: number; y: number };
  to: { x: number; y: number };
  delay: number;
}

/** How Pip looks right now: the mascot drawing, outfit layers on top, scarf colour and a description. */
export interface PipLook {
  svg: string;
  layers: { id: string; svg: string }[];
  scarfColour: string | undefined;
  alt: string;
}

interface RewardsValue {
  state: store.RewardsState;
  /** The number on the counter: coins still flying have not landed yet. */
  shownCoins: number;
  /** Changes each time the counter should give a little pulse. */
  pulse: { key: number; added: number };
  flights: Flight[];
  counterRef: RefObject<HTMLButtonElement | null>;
  earn: (coins: number, from?: Element | null) => void;
  buy: (item: WardrobeItem, to?: Element | null) => boolean;
  wear: (item: WardrobeItem) => void;
  takeOff: (slot: OutfitSlot) => void;
  reset: () => void;
  land: (id: number) => void;
  look: (wearing?: store.RewardsState['wearing']) => PipLook;
}

const RewardsContext = createContext<RewardsValue | null>(null);

const FLIGHT_MS = 700;
const STAGGER_MS = 120;

function centre(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function withArticle(name: string): string {
  return name.endsWith('s') ? name : `a ${name}`;
}

function joinNames(names: string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function RewardsProvider({ content, children }: { content: Content; children: ReactNode }) {
  const items = content.wardrobe.items;
  const { calm } = useCalm();
  const [state, setState] = useState(() => store.loadRewards(items));
  const [inFlight, setInFlight] = useState(0);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [pulse, setPulse] = useState({ key: 0, added: 0 });
  const counterRef = useRef<HTMLButtonElement | null>(null);
  const nextId = useRef(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  const commit = useCallback((next: store.RewardsState) => {
    stateRef.current = next;
    store.saveRewards(next);
    setState(next);
  }, []);

  const flightsRef = useRef<Flight[]>([]);
  const setAllFlights = useCallback((next: Flight[]) => {
    flightsRef.current = next;
    setFlights(next);
  }, []);

  const land = useCallback(
    (id: number) => {
      const f = flightsRef.current.find((x) => x.id === id);
      if (!f) return; // already landed
      setAllFlights(flightsRef.current.filter((x) => x.id !== id));
      if (f.kind === 'earn') {
        setInFlight((n) => Math.max(0, n - 1));
        setPulse((p) => ({ key: p.key + 1, added: 1 }));
        playSfx('coin');
      }
    },
    [setAllFlights],
  );

  // If a flight never reports landing (e.g. the tab was hidden), land it anyway.
  useEffect(() => {
    if (flights.length === 0) return;
    const timers = flights.map((f) => window.setTimeout(() => land(f.id), f.delay + FLIGHT_MS + 600));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [flights, land]);

  const launch = useCallback(
    (kind: Flight['kind'], count: number, from: { x: number; y: number }, to: { x: number; y: number }) => {
      const added: Flight[] = Array.from({ length: count }, (_, i) => ({
        id: nextId.current++,
        kind,
        from,
        to,
        delay: i * STAGGER_MS,
      }));
      setAllFlights([...flightsRef.current, ...added]);
    },
    [setAllFlights],
  );

  const earn = useCallback(
    (coins: number, from?: Element | null) => {
      // Saved straight away, so a refresh never loses a coin.
      commit(store.award(stateRef.current, coins));
      const target = counterRef.current;
      if (calm || !from || !target) {
        setPulse((p) => ({ key: p.key + 1, added: coins }));
        playSfx('coin');
        return;
      }
      setInFlight((n) => n + coins);
      launch('earn', coins, centre(from), centre(target));
    },
    [calm, commit, launch],
  );

  const buy = useCallback(
    (item: WardrobeItem, to?: Element | null) => {
      const next = store.buy(stateRef.current, item);
      if (!next) return false;
      commit(next);
      playSfx('buy');
      const source = counterRef.current;
      if (!calm && to && source) launch('spend', Math.min(item.price, 6), centre(source), centre(to));
      return true;
    },
    [calm, commit, launch],
  );

  const look = useCallback(
    (wearing: store.RewardsState['wearing'] = stateRef.current.wearing): PipLook => {
      const worn = (['neck', 'face', 'head'] as OutfitSlot[])
        .map((slot) => items.find((w) => w.id === wearing[slot]))
        .filter((w): w is WardrobeItem => !!w);
      return {
        svg: content.svgs[content.theme.mascot.image],
        layers: worn.filter((w) => w.asset && content.svgs[w.asset]).map((w) => ({ id: w.id, svg: content.svgs[w.asset!] })),
        scarfColour: worn.find((w) => w.slot === 'neck')?.scarfColour,
        alt: worn.length ? `${content.theme.mascot.altBase} ${joinNames(worn.map((w) => withArticle(w.name)))}` : content.theme.mascot.alt,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, items, state],
  );

  const value = useMemo<RewardsValue>(
    () => ({
      state,
      shownCoins: Math.max(0, state.coins - inFlight),
      pulse,
      flights,
      counterRef,
      earn,
      buy,
      wear: (item) => commit(store.wear(stateRef.current, item)),
      takeOff: (slot) => commit(store.takeOff(stateRef.current, slot)),
      reset: () => {
        setAllFlights([]);
        setInFlight(0);
        commit(store.initialRewards(items));
      },
      land,
      look,
    }),
    [state, inFlight, pulse, flights, earn, buy, commit, items, land, look, setAllFlights],
  );

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function useRewards(): RewardsValue {
  const v = useContext(RewardsContext);
  if (!v) throw new Error('useRewards must be used inside RewardsProvider');
  return v;
}

export { FLIGHT_MS };
