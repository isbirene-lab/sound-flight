// Six short foley gestures built with PULSEGRID's MIT-licensed source.
import { AudioEngine, mtof } from './vendor/pulsegrid/audio.js';
import { judgeFor, JUDGE } from './vendor/pulsegrid/chart.js';
import { sounds } from './sounds.js';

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

/** Flight music shares the user's master volume, limiter and output headroom. */
export async function getFlightAudio() {
  return await unlock() ? { context: audio.ctx, bus: audio.musicBus } : null;
}

/** Set the output of the flight, preview and postcard replay (0–1). */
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

function tone(layer, start, frequency, peak, attack, decay) {
  const source = audio._osc('sine', frequency, start);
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

// The material's contacts, timing and filtered noise identify the object.
// The pitched body and its octaves all follow the ornament's shared tuning.
function windowRain(layer, t, hz, level) {
  brush(layer, t, 1200, 610, .20 * level, .04, .39, 'lowpass');
  for (const [offset, gain] of [[0, .16], [.121, .09], [.286, .105]]) {
    tone(layer, t + offset, hz, gain * level, .007, .13);
    tone(layer, t + offset, hz * 2, gain * level * .20, .005, .043);
  }
}

function glassIce(layer, t, hz, level) {
  for (const [offset, gain] of [[0, .155], [.074, .11], [.225, .07]]) {
    tone(layer, t + offset, hz, gain * level, .005, .21);
    tone(layer, t + offset, hz * 2, gain * level * .49, .004, .094);
    tone(layer, t + offset, hz * 3, gain * level * .21, .004, .045);
  }
}

function bicycleBell(layer, t, hz, level) {
  for (const [offset, gain] of [[0, .158], [.175, .108]]) {
    tone(layer, t + offset, hz, gain * level, .012, .47);
    tone(layer, t + offset, hz * 2, gain * level * .35, .008, .23);
    tone(layer, t + offset, hz * 3, gain * level * .12, .007, .09);
  }
}

function windChime(layer, t, hz, level) {
  brush(layer, t, 1000, 650, .07 * level, .055, .29, 'lowpass');
  for (const [offset, gain] of [[0, .13], [.154, .084], [.365, .065]]) {
    tone(layer, t + offset, hz, gain * level, .020, .47);
    tone(layer, t + offset, hz * 2, gain * level * .24, .016, .21);
  }
}

function paperFlutter(layer, t, hz, level) {
  for (const [offset, center, gain, length] of [[0, 1280, .40, .092], [.098, 1600, .36, .065], [.197, 990, .32, .17]]) {
    brush(layer, t + offset, center, center * .58, gain * level, .009, length);
    tone(layer, t + offset, hz, .125 * level, .011, length + .05);
  }
}

function snowSteps(layer, t, hz, level) {
  for (const [offset, gain] of [[0, 1], [.29, .70]]) {
    tone(layer, t + offset, hz, gain * level * .16, .016, .20);
    brush(layer, t + offset, 610, 315, gain * level * .38, .024, .16, 'lowpass');
    brush(layer, t + offset + .034, 1040, 620, gain * level * .21, .016, .13);
  }
}

const gestures = [windowRain, glassIce, bicycleBell, windChime, paperFlutter, snowSteps];

function wireBell(layer, t) {
  // The redrawn cable rings a clear upper C, an octave above the blue bauble.
  const hz = mtof(84);
  tone(layer, t, hz, .162, .007, .42);
  tone(layer, t, hz * 2, .041, .005, .16);
  tone(layer, t, hz * 3, .014, .005, .08);
}

function playGesture(gesture, delay, gain, group = 'pickup') {
  if (!audio.ready || audio.ctx.state !== 'running' || !softBus || !gesture ||
      !Number.isFinite(delay) || !Number.isFinite(gain) || gain <= 0 || volume === 0) return;

  const start = audio.now + Math.max(0, delay) + 0.004;
  const overlapping = [...layers].filter(layer =>
    layer.group === group && layer.start <= start && start < Math.min(layer.end, layer.releaseAt));
  // Crossfade the oldest tail for rapid pickups so the new gesture stays audible.
  const limit = group === 'chord' ? 2 : maxLayers;
  if (overlapping.length >= limit) release(overlapping[0], start);
  const bus = audio.ctx.createGain();
  bus.gain.value = Math.min(1, gain);
  bus.connect(softBus);
  const layer = { group, bus, start, end: start, releaseAt: Infinity, sources: new Map() };
  layers.add(layer);
  gesture(layer, start);
}

/** Play one item at an optional future onset, at up to its authored level. */
export function playItem(id, delay = 0, gain = 1) {
  if (!Number.isInteger(id) || !gestures[id]) return;
  const hz = mtof(sounds[id].midi);
  playGesture((layer, t) => gestures[id](layer, t, hz, 1), delay, gain);
}

/** One bell-like note on the paper tree, with its original material underneath. */
export function playTreeNote(id, delay = 0, gain = 1) {
  if (!Number.isInteger(id) || !gestures[id]) return;
  const hz = mtof(sounds[id].midi);
  playGesture((layer, t) => {
    gestures[id](layer, t, hz, .25);
    tone(layer, t, hz, .235, .012, .57);
    tone(layer, t, hz * 2, .065, .008, .32);
    tone(layer, t, hz * 3, .022, .006, .11);
  }, delay, gain);
}

/** A soft rolled chord in the supplied MIDI voicing, with its own voice pool. */
export function playTreeChord(midiNotes, delay = 0, duration = .6, gain = 1) {
  if (!Array.isArray(midiNotes) || !Number.isFinite(duration) || duration <= 0) return;
  const notes = midiNotes.filter(m => Number.isInteger(m) && m >= 0 && m <= 127).slice(0, 6);
  if (!notes.length) return;
  const length = Math.min(3, Math.max(.12, duration));
  const step = Math.min(.047, length * .28 / Math.max(1, notes.length - 1));
  const level = .097 / Math.sqrt(notes.length);
  playGesture((layer, t) => {
    notes.forEach((midi, i) => {
      const hz = mtof(midi), offset = step * i;
      const tail = length - offset;
      tone(layer, t + offset, hz, level, .027, tail * .90);
      tone(layer, t + offset, hz * 2, level * .24, .017, tail * .52);
    });
  }, delay, gain, 'chord');
}

/** Play a successful connection during flight or when its garland lights again. */
export function playWireLight(delay = 0, gain = 1) {
  playGesture(wireBell, delay, gain);
}
