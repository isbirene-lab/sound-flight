// Six short foley gestures built with PULSEGRID's MIT-licensed source.
import { AudioEngine } from './vendor/pulsegrid/audio.js';
import { judgeFor, JUDGE } from './vendor/pulsegrid/chart.js';

const audio = new AudioEngine();
const layers = new Set();
const maxLayers = 3;
let volume = 0.55;
let softBus;

/** Call in a keyboard, pointer or touch gesture. No sound plays on unlock. */
export async function unlock() {
  audio.musicVolume = volume;
  try {
    const ready = await audio.init();
    if (ready && !softBus) {
      softBus = audio.ctx.createBiquadFilter();
      softBus.type = 'lowpass';
      softBus.frequency.value = 1900;
      softBus.Q.value = 0;
      // Roll off the remaining upper edge of the noisier paper and snow swishes.
      const trebleRollOff = audio.ctx.createBiquadFilter();
      trebleRollOff.type = 'lowpass';
      trebleRollOff.frequency.value = 2450;
      trebleRollOff.Q.value = 0;
      softBus.connect(trebleRollOff).connect(audio.musicBus);
      // Fixed post-limiter headroom even when the user's volume is at 100%.
      const outputTrim = audio.ctx.createGain();
      outputTrim.gain.value = 0.62;
      audio.limiter.disconnect(audio.ctx.destination);
      audio.limiter.connect(outputTrim).connect(audio.ctx.destination);
    }
    return ready;
  } catch {
    return false;
  }
}

/** Set the output of both live pickups and the postcard replay (0–1). */
export function setVolume(value) {
  if (!Number.isFinite(value)) return;
  volume = Math.min(1, Math.max(0, value));
  audio.setMusicVolume(volume);
}

// Fade an entire gesture together, including any delayed taps it contains.
function release(layer, when) {
  if (layer.releaseAt <= when) return;
  layer.releaseAt = when;
  layer.bus.gain.cancelScheduledValues(when);
  layer.bus.gain.setTargetAtTime(0, when, 0.006);
  for (const [source, naturalEnd] of layer.sources) source.stop(Math.min(naturalEnd, when + 0.036));
}

/** Fade pending and sounding pickups without changing the user's volume. */
export function stopSounds() {
  for (const layer of layers) release(layer, audio.now);
}

/** PULSEGRID's timing judgement is available for visual feedback. */
export function judgeOffset(milliseconds) {
  if (!Number.isFinite(milliseconds)) return null;
  const grade = judgeFor(milliseconds / 1000);
  return grade === JUDGE.MISS ? null : { label: grade.id, weight: grade.weight };
}

function envelope(layer, source, input, start, peak, attack, decay) {
  const amp = audio.ctx.createGain();
  const end = audio._adsr(amp, start, {
    peak, a: attack, d: decay * 0.74, s: 0.08, dur: attack + decay * 0.75, r: decay * 0.25,
  });
  input.connect(amp).connect(layer.bus);
  layer.sources.set(source, end);
  source.onended = () => {
    layer.sources.delete(source);
    if (!layer.sources.size) {
      layer.bus.disconnect();
      layers.delete(layer);
    }
  };
  layer.end = Math.max(layer.end, end);
  source.stop(end);
}

function tone(layer, start, from, to, peak, attack, decay) {
  const source = audio._osc('sine', from, start);
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, start + attack + decay);
  envelope(layer, source, source, start, peak, attack, decay);
}

function brush(layer, start, frequency, endFrequency, peak, attack, decay, type = 'bandpass') {
  const source = audio._noiseSource(start);
  const filter = audio.ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(frequency, start);
  filter.frequency.exponentialRampToValueAtTime(endFrequency, start + attack + decay);
  source.connect(filter);
  envelope(layer, source, filter, start, peak, attack, decay);
}

function windowRain(layer, t) {
  // A little diffuse patter behind three damped contacts on glass.
  brush(layer, t, 1160, 680, 0.20, 0.065, 0.43, 'lowpass');
  for (const [offset, pitch, gain] of [[0.025, 650, 0.17], [0.154, 820, 0.12], [0.336, 545, 0.145]]) {
    tone(layer, t + offset, pitch, pitch * 0.62, gain, 0.011, 0.095);
  }
}

function glassIce(layer, t) {
  // Two short ice contacts, then a smaller chip settling against the glass.
  for (const [offset, pitch, gain] of [[0, 1010, 0.155], [0.083, 1385, 0.115], [0.265, 1165, 0.10]]) {
    tone(layer, t + offset, pitch, pitch * 0.982, gain, 0.009, 0.16);
    tone(layer, t + offset + 0.005, pitch * 1.39, pitch * 1.36, gain * 0.30, 0.009, 0.075);
  }
}

function bicycleBell(layer, t) {
  // A distant double strike. Most of the energy stays in the round body tone.
  for (const [offset, gain] of [[0, 0.132], [0.19, 0.108]]) {
    tone(layer, t + offset, 762, 760, gain, 0.017, 0.43);
    tone(layer, t + offset + 0.004, 1518, 1513, gain * 0.28, 0.014, 0.22);
  }
}

function windChime(layer, t) {
  // Lower hollow tubes rocking past each other at unequal intervals.
  for (const [offset, pitch, gain] of [[0, 391, 0.107], [0.167, 523, 0.108], [0.391, 440, 0.096]]) {
    tone(layer, t + offset, pitch, pitch * 0.998, gain, 0.026, 0.55);
    tone(layer, t + offset, pitch * 2.42, pitch * 2.41, gain * 0.23, 0.018, 0.18);
  }
}

function paperFlutter(layer, t) {
  // A sheet bends, flicks back, then settles with a longer, dry rub.
  for (const [offset, pitch, gain, length] of [[0, 1240, 0.60, 0.092], [0.118, 1710, 0.49, 0.067], [0.217, 1040, 0.54, 0.19]]) {
    brush(layer, t + offset, pitch, pitch * 0.57, gain, 0.014, length);
    tone(layer, t + offset, 168, 106, 0.036, 0.015, length * 0.72);
  }
}

function snowSteps(layer, t) {
  // Two low, compact crunches with a soft granular scuff under each foot.
  for (const [offset, gain] of [[0, 1], [0.32, 0.80]]) {
    tone(layer, t + offset, 134, 74, gain * 0.103, 0.024, 0.155);
    brush(layer, t + offset, 630, 330, gain * 0.49, 0.032, 0.18, 'lowpass');
    brush(layer, t + offset + 0.042, 1150, 670, gain * 0.24, 0.022, 0.17);
  }
}

const gestures = [windowRain, glassIce, bicycleBell, windChime, paperFlutter, snowSteps];

function wireBell(layer, t) {
  // A single struck bell. Its quiet, slightly inharmonic upper partials
  // decay first, leaving a rounded E5 that fits the winter sound palette.
  tone(layer, t, 660, 658, 0.205, 0.009, 0.49);
  tone(layer, t, 1321, 1318, 0.052, 0.005, 0.23);
  tone(layer, t, 1732, 1727, 0.023, 0.005, 0.13);
}

function playGesture(gesture, delay, gain) {
  if (!audio.ready || audio.ctx.state !== 'running' || !softBus || !gesture ||
      !Number.isFinite(delay) || !Number.isFinite(gain) || gain <= 0 || volume === 0) return;

  const start = audio.now + Math.max(0, delay) + 0.004;
  const overlapping = [...layers].filter(layer =>
    layer.start <= start && start < Math.min(layer.end, layer.releaseAt));
  // Crossfade the oldest tail for rapid pickups so the new gesture stays audible.
  if (overlapping.length >= maxLayers) release(overlapping[0], start);
  const bus = audio.ctx.createGain();
  bus.gain.value = Math.min(1, gain);
  bus.connect(softBus);
  const layer = { bus, start, end: start, releaseAt: Infinity, sources: new Map() };
  layers.add(layer);
  gesture(layer, start);
}

/** Play one item at an optional future onset, at up to its authored level. */
export function playItem(id, delay = 0, gain = 1) {
  if (Number.isInteger(id)) playGesture(gestures[id], delay, gain);
}

/** Play a successful connection during flight or when its garland lights again. */
export function playWireLight(delay = 0, gain = 1) {
  playGesture(wireBell, delay, gain);
}
