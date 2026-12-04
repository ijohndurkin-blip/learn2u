/**
 * Read-aloud using the browser's built-in speech (works offline on most devices).
 * Optional recorded audio files take priority when content provides them.
 */
let muted = false;
let voice: SpeechSynthesisVoice | null = null;
let currentAudio: HTMLAudioElement | null = null;
/** Browsers only allow sound after the first tap. Until then, the latest line waits here. */
let unlocked = false;
let pending: { text: string; audioUrl?: string | null } | null = null;
let speechPrimed = false;
/** Only the newest line is spoken: older ones that have not started yet are dropped. */
let token = 0;
/** Kept so Chrome does not tidy the utterance away while it is still speaking. */
let currentUtterance: SpeechSynthesisUtterance | null = null;
/** Chrome can silently drop a line queued in the same moment as cancel(), so wait a beat. */
const AFTER_CANCEL_MS = 60;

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
  else primeSpeech(); // turning sound on is a tap, so speech can be unlocked here
}

export function isMuted(): boolean {
  return muted;
}

export function stopSpeaking(): void {
  token++;
  synth?.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

/** Speak a line. Cancels anything already being spoken so lines never pile up. */
export function speak(text: string, audioUrl?: string | null): void {
  if (muted) return;
  if (!unlocked) {
    pending = { text, audioUrl };
    return;
  }
  pending = null;
  stopSpeaking();
  const mine = token;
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
  window.setTimeout(() => {
    if (mine !== token || muted) return; // a newer line, or sound was turned off
    currentUtterance = u;
    synth.speak(u);
  }, AFTER_CANCEL_MS);
}

let audioCtx: AudioContext | null = null;

/** The shared audio context for sound effects, once a tap has unlocked it. */
export function getAudioContext(): AudioContext | null {
  return audioCtx;
}

/**
 * Must be called from a tap (e.g. the Start button): iPad only allows sound
 * after a user gesture.
 */
export function unlockAudio(): void {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state !== 'running') void audioCtx.resume();
  } catch {
    audioCtx = null;
  }
  primeSpeech();
  if (!unlocked) {
    unlocked = true;
    const waiting = pending;
    pending = null;
    if (waiting) speak(waiting.text, waiting.audioUrl);
  }
}

/** iPad needs one utterance started from a tap before it will speak later lines. */
function primeSpeech(): void {
  if (!synth || muted || speechPrimed) return;
  speechPrimed = true;
  synth.speak(new SpeechSynthesisUtterance(''));
}

/** The first tap or key press anywhere unlocks sound and reads out any line that was waiting. */
if (typeof document !== 'undefined') {
  const firstInput = () => {
    document.removeEventListener('pointerdown', firstInput, true);
    document.removeEventListener('keydown', firstInput, true);
    unlockAudio();
  };
  document.addEventListener('pointerdown', firstInput, true);
  document.addEventListener('keydown', firstInput, true);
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
