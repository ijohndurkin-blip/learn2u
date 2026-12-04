import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/** Teacher settings, kept on this device only. */
export interface Settings {
  /** Calm mode: less movement, no confetti, quieter and fewer sound effects. */
  calm: boolean;
}

export const SETTINGS_KEY = 'learn2u.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Settings> | null;
    return { calm: raw?.calm === true };
  } catch {
    return { calm: false };
  }
}

function saveSettings(s: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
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
      const next = { ...settings, calm: on };
      saveSettings(next);
      setSettings(next);
    },
  };
  return <CalmContext.Provider value={value}>{children}</CalmContext.Provider>;
}

export function useCalm(): CalmValue {
  return useContext(CalmContext);
}
