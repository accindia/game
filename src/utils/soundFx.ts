// Lightweight Howler + Web Audio API sound engine for subtle reward claim, voice room join, and game FX
import { Howl } from 'howler';

let audioCtx: AudioContext | null = null;
let ambientTimer: number | null = null;
let currentAmbientMood: string = 'none';
let rewardSuccessHowl: Howl | null = null;
let roomJoinHowl: Howl | null = null;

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

interface ChimeNote {
  freq: number;
  start: number;
  dur: number;
  amp: number;
}

function buildWavChimeDataUri(notes: ChimeNote[], totalDurSec: number, sampleRate = 22050): string {
  const numSamples = Math.max(1, Math.floor(totalDurSec * sampleRate));
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (const note of notes) {
      if (t >= note.start && t <= note.start + note.dur) {
        const localT = t - note.start;
        const attack = Math.min(1, localT / 0.014);
        const decay = Math.exp((-4.2 * localT) / note.dur);
        const env = attack * decay;
        // Soft fundamental + gentle harmonic shimmer
        const fundamental = Math.sin(2 * Math.PI * note.freq * localT);
        const overtone = 0.22 * Math.sin(2 * Math.PI * note.freq * 2 * localT);
        sample += note.amp * env * (fundamental + overtone);
      }
    }
    const clamped = Math.max(-0.92, Math.min(0.92, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function getRewardSuccessHowl(): Howl | null {
  if (typeof window === 'undefined') return null;
  if (!rewardSuccessHowl) {
    const src = buildWavChimeDataUri(
      [
        { freq: 523.25, start: 0.0, dur: 0.22, amp: 0.26 },
        { freq: 659.25, start: 0.07, dur: 0.24, amp: 0.28 },
        { freq: 783.99, start: 0.14, dur: 0.28, amp: 0.3 },
        { freq: 1046.5, start: 0.22, dur: 0.42, amp: 0.28 },
      ],
      0.68
    );
    rewardSuccessHowl = new Howl({
      src: [src],
      format: ['wav'],
      volume: 0.34,
      preload: true,
    });
  }
  return rewardSuccessHowl;
}

function getRoomJoinHowl(): Howl | null {
  if (typeof window === 'undefined') return null;
  if (!roomJoinHowl) {
    const src = buildWavChimeDataUri(
      [
        { freq: 587.33, start: 0.0, dur: 0.18, amp: 0.24 },
        { freq: 880.0, start: 0.08, dur: 0.32, amp: 0.26 },
      ],
      0.44
    );
    roomJoinHowl = new Howl({
      src: [src],
      format: ['wav'],
      volume: 0.3,
      preload: true,
    });
  }
  return roomJoinHowl;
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
  success() {
    try {
      const howl = getRewardSuccessHowl();
      if (howl) {
        howl.play();
        return;
      }
    } catch {
      // fall back cleanly to Web Audio tones
    }
    playTone(523.25, 0.16, 'sine', 0.09, 0);
    playTone(659.25, 0.16, 'sine', 0.09, 0.07);
    playTone(783.99, 0.2, 'sine', 0.1, 0.14);
    playTone(1046.5, 0.26, 'triangle', 0.1, 0.22);
  },
  roomJoin() {
    try {
      const howl = getRoomJoinHowl();
      if (howl) {
        howl.play();
        return;
      }
    } catch {
      // fall back cleanly to Web Audio tones
    }
    playTone(587.33, 0.14, 'sine', 0.08, 0);
    playTone(880.0, 0.22, 'sine', 0.09, 0.08);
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
