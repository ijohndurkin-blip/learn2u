/**
 * Read-aloud using the browser's built-in speech (works offline on most devices).
 * Optional recorded audio files take priority when content provides them.
 */
let muted = false;
let voice: SpeechSynthesisVoice | null = null;
let currentAudio: HTMLAudioElement | null = null;

const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

function pickVoice(): void {
  if (!synth) return;
  const voices = synth.getVoices();
  voice =
    voices.find((v) => v.lang === 'en-GB' && v.localService) ??
    voices.find((v) => v.lang === 'en-GB') ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null;
}
if (synth) {
  pickVoice();
  synth.addEventListener?.('voiceschanged', pickVoice);
}

export function setMuted(value: boolean): void {
  muted = value;
  if (muted) stopSpeaking();
}

export function isMuted(): boolean {
  return muted;
}

export function stopSpeaking(): void {
  synth?.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

/** Speak a line. Cancels anything already being spoken so lines never pile up. */
export function speak(text: string, audioUrl?: string | null): void {
  if (muted) return;
  stopSpeaking();
  if (audioUrl) {
    currentAudio = new Audio(audioUrl);
    currentAudio.volume = 0.9;
    void currentAudio.play().catch(() => undefined);
    return;
  }
  if (!synth) return;
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, '.'));
  u.lang = 'en-GB';
  if (voice) u.voice = voice;
  u.rate = 0.9;
  u.pitch = 1.05;
  u.volume = 0.9;
  synth.speak(u);
}

let audioCtx: AudioContext | null = null;

/**
 * Must be called from a tap (e.g. the Start button): iPad only allows sound
 * after a user gesture.
 */
export function unlockAudio(): void {
  try {
    audioCtx ??= new AudioContext();
    void audioCtx.resume();
  } catch {
    audioCtx = null;
  }
  if (synth && !muted) {
    const u = new SpeechSynthesisUtterance('');
    synth.speak(u);
  }
}

/** A short, quiet two-note chime for a correct answer. Never loud, never a buzzer. */
export function chime(): void {
  if (muted || !audioCtx) return;
  const now = audioCtx.currentTime;
  [659.25, 880].forEach((freq, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = now + i * 0.12;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}
