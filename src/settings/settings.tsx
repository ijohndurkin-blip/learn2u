import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import config from '../../data/config.json';

/** Teacher settings, kept on this device only. */
export interface Settings {
  /** Calm mode: less movement, no confetti, quieter and fewer sound effects. */
  calm: boolean;
  /** The level the teacher wants describing words to start at (from data/levels.json). */
  startLevel: number;
}

export const SETTINGS_KEY = 'learn2u.settings.v1';

const { minLevel, maxLevel, defaultStartLevel } = config.adaptation;

/** A saved start level is only used if it is a whole number inside the levels. */
export function validStartLevel(n: unknown): number {
  return Number.isInteger(n) && (n as number) >= minLevel && (n as number) <= maxLevel ? (n as number) : defaultStartLevel;
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Settings> | null;
    return { calm: raw?.calm === true, startLevel: validStartLevel(raw?.startLevel) };
  } catch {
    return { calm: false, startLevel: defaultStartLevel };
  }
}

/** Saves some settings, keeping the others as they are stored. */
export function saveSettings(patch: Partial<Settings>): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...loadSettings(), ...patch }));
  } catch {
    // Not remembered, but still applied for this visit.
  }
}

const QUERY = '(prefers-reduced-motion: reduce)';

/** Follows the device's own "reduce motion" setting, live. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.(QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return;
    const update = () => setReduced(mq.matches);
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

interface CalmValue {
  /** True when the teacher turned calm mode on, or the device asks for reduced motion. */
  calm: boolean;
  teacherCalm: boolean;
  deviceReducedMotion: boolean;
  setTeacherCalm: (on: boolean) => void;
}

const CalmContext = createContext<CalmValue>({
  calm: false,
  teacherCalm: false,
  deviceReducedMotion: false,
  setTeacherCalm: () => undefined,
});

export function CalmProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(loadSettings);
  const deviceReducedMotion = useReducedMotion();
  const value: CalmValue = {
    calm: settings.calm || deviceReducedMotion,
    teacherCalm: settings.calm,
    deviceReducedMotion,
    setTeacherCalm: (on) => {
      saveSettings({ calm: on });
      setSettings((prev) => ({ ...prev, calm: on }));
    },
  };
  return <CalmContext.Provider value={value}>{children}</CalmContext.Provider>;
}

export function useCalm(): CalmValue {
  return useContext(CalmContext);
}
