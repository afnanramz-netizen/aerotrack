/**
 * All sound is synthesised with the Web Audio API — no audio files to ship,
 * license, or fetch. A quiet three-oscillator pad (slowly swept by an LFO on
 * a lowpass filter) stands in for cockpit ambience; a short two-note sine
 * chime confirms a selection or a toggle.
 */

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;

interface AmbientNodes {
  oscillators: OscillatorNode[];
  lfo: OscillatorNode;
  gain: GainNode;
}

let ambient: AmbientNodes | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Ctor === undefined) return null;
  if (audioContext === null) {
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.6;
    masterGain.connect(audioContext.destination);
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

/** A soft two-note confirmation chime: aircraft selected, or sound just turned on. */
export function playChime(): void {
  const ctx = ensureContext();
  if (ctx === null || masterGain === null) return;
  const now = ctx.currentTime;
  const notes = [880, 1318.5]; // A5, E6
  for (const [index, freq] of notes.entries()) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const start = now + index * 0.07;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(start);
    osc.stop(start + 0.55);
  }
}

/** Starts or stops the looping ambient pad. Idempotent. */
export function setAmbientEnabled(enabled: boolean): void {
  const ctx = ensureContext();
  if (ctx === null || masterGain === null) return;

  if (enabled) {
    if (ambient !== null) return;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(masterGain);
    gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 1.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.4;
    filter.connect(gain);

    const oscillators = [110, 164.81, 220].map((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    ambient = { oscillators, lfo, gain };
    return;
  }

  if (ambient === null) return;
  const { oscillators, lfo, gain } = ambient;
  const stopAt = ctx.currentTime + 0.8;
  gain.gain.linearRampToValueAtTime(0, stopAt);
  for (const osc of oscillators) osc.stop(stopAt + 0.05);
  lfo.stop(stopAt + 0.05);
  ambient = null;
}
