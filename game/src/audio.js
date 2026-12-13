// audio.js — WebAudio synth sound effects, no audio files. A tiny helper
// builds tones and filtered noise; M toggles mute.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freqFrom, freqTo, seconds, type = 'sine', gain = 0.16, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noise(seconds, filterFreq, gain = 0.14, delay = 0, sweepTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + seconds);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  castWhoosh: () => noise(0.45, 500, 0.12, 0, 1800),
  plop: () => { tone(420, 140, 0.18, 'sine', 0.2); noise(0.15, 900, 0.06); },
  nibble: () => tone(700, 520, 0.08, 'sine', 0.07),
  bite: () => { tone(1180, 1180, 0.14, 'triangle', 0.22); tone(1560, 1560, 0.2, 'triangle', 0.2, 0.09); },
  hook: () => { noise(0.2, 1400, 0.14, 0, 500); tone(300, 620, 0.16, 'triangle', 0.14); },
  reelClick: () => noise(0.03, 2600, 0.05),
  surge: () => noise(0.5, 700, 0.13, 0, 240),
  splash: () => noise(0.55, 800, 0.2, 0, 300),
  snap: () => { tone(1500, 200, 0.22, 'square', 0.1); noise(0.2, 2000, 0.12); },
  coin: () => { tone(1320, 1320, 0.09, 'square', 0.06); tone(1760, 1760, 0.16, 'square', 0.06, 0.07); },
  catchJingle: () => [660, 880, 1100].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.14, i * 0.1)),
  uiClick: () => tone(880, 660, 0.06, 'triangle', 0.07),
};
