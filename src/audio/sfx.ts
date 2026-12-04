import { getAudioContext, isMuted } from './speak';

/**
 * Short, soft sound effects made with the Web Audio API: no audio files to download.
 * Every sound is quiet (peak gain 0.06 or less), fades in (no clicks), is under 0.8 s,
 * uses only sine and triangle tones (no buzzers), and is silenced by the mute button.
 */
export type SfxName = 'place' | 'coin' | 'cheer' | 'fanfare' | 'buy';

let calm = false;
let master: { ctx: AudioContext; gain: GainNode } | null = null;

/** Calm mode: half volume, and only the coin sound plays. */
export function setSfxCalm(value: boolean): void {
  calm = value;
}

function output(ctx: AudioContext): GainNode {
  if (master?.ctx !== ctx) {
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 4000;
    gain.connect(soften).connect(ctx.destination);
    master = { ctx, gain };
  }
  return master.gain;
}

interface Tone {
  freq: number;
  /** Seconds after now. */
  at: number;
  dur: number;
  peak: number;
  type?: OscillatorType;
  /** Glide to this frequency over the tone. */
  to?: number;
}

const SOUNDS: Record<SfxName, Tone[]> = {
  // A soft wooden "plop" as a tile lands in its slot.
  place: [{ freq: 440, to: 250, at: 0, dur: 0.16, peak: 0.06 }],
  // A little bell "ting" as each snowflake reaches the counter.
  coin: [
    { freq: 1318.5, at: 0, dur: 0.26, peak: 0.04, type: 'triangle' },
    { freq: 1975.5, at: 0.05, dur: 0.3, peak: 0.025 },
  ],
  // Three rising notes when a phrase is finished.
  cheer: [
    { freq: 523.25, at: 0, dur: 0.2, peak: 0.045 },
    { freq: 659.25, at: 0.09, dur: 0.2, peak: 0.045 },
    { freq: 783.99, at: 0.18, dur: 0.3, peak: 0.045 },
  ],
  // A quiet five-note arpeggio at the end of a round.
  fanfare: [
    { freq: 523.25, at: 0, dur: 0.22, peak: 0.045, type: 'triangle' },
    { freq: 659.25, at: 0.09, dur: 0.22, peak: 0.045, type: 'triangle' },
    { freq: 783.99, at: 0.18, dur: 0.22, peak: 0.045, type: 'triangle' },
    { freq: 1046.5, at: 0.27, dur: 0.25, peak: 0.045, type: 'triangle' },
    { freq: 1318.5, at: 0.36, dur: 0.4, peak: 0.04 },
  ],
  // A sparkle when Pip gets a new outfit.
  buy: [
    { freq: 1568, at: 0, dur: 0.18, peak: 0.03, type: 'triangle' },
    { freq: 1760, at: 0.06, dur: 0.18, peak: 0.03, type: 'triangle' },
    { freq: 2093, at: 0.12, dur: 0.2, peak: 0.03, type: 'triangle' },
    { freq: 2637, at: 0.18, dur: 0.3, peak: 0.025, type: 'triangle' },
  ],
};

export function playSfx(name: SfxName): void {
  if (isMuted()) return;
  if (calm && name !== 'coin') return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const out = output(ctx);
  const volume = calm ? 0.5 : 1;
  const now = ctx.currentTime + 0.01;
  for (const t of SOUNDS[name]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = t.type ?? 'sine';
    const start = now + t.at;
    osc.frequency.setValueAtTime(t.freq, start);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, start + t.dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(t.peak * volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + t.dur + 0.05);
  }
}
