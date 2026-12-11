import { sounds } from './sounds.js';

// Six eighth notes to a bar. A sixteenth-note grid lets quick pickups stay close.
const BAR = 12;
const PULSE = BAR / 2;
const PICKUP = .10;
const harmony = [
  { name: 'C', notes: [48, 55, 64] },
  { name: 'F', notes: [53, 57, 60] },
  { name: 'Am', notes: [45, 52, 60] },
  { name: 'G', notes: [43, 55, 59, 62] },
];
const phrase = ['C', 'F', 'Am', 'G'];

function chordForBar(melody, bar) {
  const preferred = phrase[bar % phrase.length];
  let best = -Infinity, choice = harmony[0];
  for (const chord of harmony) {
    let score = chord.name === preferred ? 1 : 0;
    for (const {midi, tick} of melody) {
      // Weight the melody on the two main pulses of the bar.
      if (chord.notes.some(note => note % 12 === midi % 12)) score += tick % PULSE === 0 ? 2 : 1;
    }
    if (score > best) { best = score; choice = chord; }
  }
  return choice.notes;
}

function accompanimentFor(beats, notes, tickLength) {
  if (!notes.length) return [];
  const bars = [];
  for (const beat of beats) {
    const bar = Math.floor(beat.tick / BAR);
    bars[bar] ??= [];
    if (beat.noteIndex !== null) {
      bars[bar].push({midi: sounds[notes[beat.noteIndex].id].midi, tick: beat.tick});
    }
  }
  const backing = [];
  const pulseLength = PULSE * tickLength;
  function place(tick, midi, length, gain) {
    backing.push({t: PICKUP + tick * tickLength, midi, duration: length * pulseLength, gain});
  }
  const lastTick = beats.at(-1).tick;
  for (let bar = 0; bar < bars.length; bar++) {
    const downbeat = bar * BAR;
    const chord = chordForBar(bars[bar] ?? [], bar);
    place(downbeat, chord, 1.18, .90);
    if (downbeat + PULSE <= lastTick) place(downbeat + PULSE, chord.slice(1), .88, .70);
  }
  // Give the player's last note its own space before the soft G–C cadence.
  const cadence = (Math.floor(lastTick / PULSE) + 1) * PULSE;
  place(cadence, [43, 55, 59, 62], .95, .76);
  place(cadence + PULSE, [48, 55, 60, 64], 1.75, .98);
  return backing;
}

// Keep the printed top-to-bottom order. An ornament and a finished wire can
// sound together, but each gets exactly one attack and one visual cue.
export function arrangeTree(record, scoreRows) {
  const beats = [];
  let tick = 0, previousStamp = null;
  for (const [rowIndex, {noteIndices, wireIndices}] of scoreRows.entries()) {
    const count = Math.max(noteIndices.length, wireIndices.length);
    const row = Array.from({length: count}, () => ({rowIndex, noteIndex: null, wireIndex: null}));
    for (const [slot, index] of noteIndices.entries()) {
      row[Math.floor(slot * count / noteIndices.length)].noteIndex = index;
    }
    for (const [slot, index] of wireIndices.entries()) {
      row[Math.floor(slot * count / wireIndices.length)].wireIndex = index;
    }
    for (const beat of row) {
      const stamp = beat.noteIndex !== null ? record.notes[beat.noteIndex].t : record.lights[beat.wireIndex].t;
      if (previousStamp !== null) {
        const gap = Math.abs(stamp - previousStamp);
        tick += gap < .4 ? 1 : gap < 1.4 ? 2 : gap < 3 ? 3 : 4;
      }
      previousStamp = stamp;
      beats.push({...beat, tick});
    }
  }
  if (!beats.length) return {beats, accompaniment: [], duration: 0};
  // Keep dense flights brisk without racing past what the ear can distinguish.
  const tickLength = Math.max(.08, Math.min(.108, 10.25 / Math.max(1, tick)));
  for (const beat of beats) beat.t = PICKUP + beat.tick * tickLength;
  const accompaniment = accompanimentFor(beats, record.notes, tickLength);
  const ending = accompaniment.at(-1);
  const duration = Math.max(beats.at(-1).t + 1.05, ending ? ending.t + ending.duration + .12 : 0);
  return {beats, accompaniment, duration};
}
