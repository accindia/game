// Clean Web Audio API synthesizer for game FX, gift chimes, and Party Club ambient DJ beats

let audioCtx: AudioContext | null = null;
let ambientTimer: number | null = null;
let currentAmbientMood: string = 'none';

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.12, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  } catch {
    // ignore audio block
  }
}

export const SoundFX = {
  tap() {
    playTone(540, 0.06, 'triangle', 0.08);
  },
  dice() {
    playTone(280, 0.05, 'square', 0.05, 0);
    playTone(360, 0.05, 'square', 0.05, 0.06);
    playTone(480, 0.07, 'triangle', 0.07, 0.12);
  },
  gift() {
    playTone(523.25, 0.14, 'sine', 0.1, 0);
    playTone(659.25, 0.14, 'sine', 0.1, 0.08);
    playTone(783.99, 0.18, 'sine', 0.12, 0.16);
    playTone(1046.5, 0.28, 'triangle', 0.12, 0.24);
  },
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => playTone(n, 0.22, 'triangle', 0.12, idx * 0.09));
  },
  levelUp() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => playTone(n, 0.24, 'sine', 0.11, idx * 0.08));
  },
  pad(index: number) {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const freq = scale[index % scale.length];
    playTone(freq, 0.28, index % 2 === 0 ? 'triangle' : 'sine', 0.14);
  },
};

export function stopAmbientMusic() {
  if (ambientTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(ambientTimer);
    ambientTimer = null;
  }
  currentAmbientMood = 'none';
}

export function startAmbientMusic(mood: 'chill' | 'bollywood' | 'lofi' | 'party' | 'none') {
  stopAmbientMusic();
  if (mood === 'none' || typeof window === 'undefined') return;
  currentAmbientMood = mood;

  const chordsByMood: Record<string, number[][]> = {
    chill: [
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ],
    lofi: [
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 349.23],
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
    ],
    bollywood: [
      [293.66, 369.99, 440.0],
      [246.94, 293.66, 369.99],
      [196.0, 246.94, 293.66],
      [220.0, 277.18, 329.63],
    ],
    party: [
      [130.81, 261.63, 329.63],
      [146.83, 293.66, 349.23],
      [164.81, 329.63, 392.0],
      [196.0, 392.0, 493.88],
    ],
  };

  const tempoMs = mood === 'party' ? 520 : mood === 'bollywood' ? 680 : 1200;
  let step = 0;

  const tick = () => {
    if (currentAmbientMood !== mood) return;
    const chords = chordsByMood[mood] || chordsByMood.chill;
    const chord = chords[step % chords.length];
    chord.forEach((f, idx) => {
      playTone(f, tempoMs / 1100, mood === 'party' ? 'triangle' : 'sine', mood === 'party' ? 0.045 : 0.03, idx * 0.04);
    });
    if (mood === 'party' || mood === 'bollywood') {
      playTone(95, 0.08, 'sine', 0.07, 0);
      if (step % 2 === 1) {
        playTone(180, 0.05, 'triangle', 0.04, tempoMs / 2000);
      }
    }
    step += 1;
  };

  tick();
  ambientTimer = window.setInterval(tick, tempoMs);
}
