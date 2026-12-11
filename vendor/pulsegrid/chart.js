/* =========================================================================
   chart.js — turn a rendered song into playable notes.

   Charts are derived from the music rather than authored beside it, so a
   note can never be out of sync with what you hear: the lead line you are
   hitting *is* the lead line that is playing.

   Parts are placed in priority order — the melody first, then drums, then
   the arpeggio as filler — and a lower-priority part is only allowed in
   where it does not crowd what is already there.
   ========================================================================= */

export const DIFFICULTIES = [
  {
    id: 'easy',
    name: 'EASY',
    color: '#7bffb2',
    // The melody alone leaves seconds of dead air, so the kick fills the rests.
    parts: ['lead', 'kick'],
    grid: { lead: 2, kick: 1 },   // melody on eighths, kick on downbeats only
    gapBeats: 0.9,                // minimum spacing, in beats, so it scales with tempo
    laneGapBeats: 1.8,
    absMinGap: 0.30,              // ...but never closer than this in seconds
    absLaneGap: 0.46,
    maxPerSecond: 3,
    maxChord: 1,
    lanes: 4,
    fillGapBeats: 2.0,            // longest silence allowed before filler goes in
    absFillGap: 1.0,
    holds: false,
    holdMinBeats: Infinity,
  },
  {
    id: 'normal',
    name: 'NORMAL',
    color: '#ffd166',
    parts: ['lead', 'kick', 'snare'],
    grid: { lead: 2, kick: 2, snare: 2 },
    gapBeats: 0.45,
    laneGapBeats: 0.9,
    absMinGap: 0.16,
    absLaneGap: 0.26,
    maxPerSecond: 5.5,
    maxChord: 2,
    lanes: 4,
    fillGapBeats: 1.6,
    absFillGap: 0.8,
    holds: true,
    holdMinBeats: 1.0,
  },
  {
    id: 'hard',
    name: 'HARD',
    color: '#ff5d6c',
    parts: ['lead', 'kick', 'snare', 'arp'],
    // The lead may use sixteenths; the filler parts stay on eighths so the
    // leftovers they drop into still read as a musical line.
    grid: { lead: 4, kick: 4, snare: 4, arp: 2 },
    gapBeats: 0.22,
    laneGapBeats: 0.45,
    absMinGap: 0.098,
    absLaneGap: 0.16,
    maxPerSecond: 8,
    maxChord: 2,
    lanes: 4,
    fillGapBeats: 1.2,
    absFillGap: 0.6,
    holds: true,
    holdMinBeats: 0.8,
  },
];

export function difficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[0];
}

/** Melody first, then the backbeat, then filler. */
const PART_PRIORITY = ['lead', 'kick', 'snare', 'arp', 'bass'];

const EPS = 1e-3;

function lowerBound(arr, x) {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < x) lo = mid + 1; else hi = mid;
  }
  return lo;
}

/** Smallest distance from `t` to any value in the sorted array. */
function nearest(sorted, t) {
  if (sorted.length === 0) return Infinity;
  const i = lowerBound(sorted, t);
  let best = Infinity;
  if (i < sorted.length) best = Math.min(best, sorted[i] - t);
  if (i > 0) best = Math.min(best, t - sorted[i - 1]);
  return Math.abs(best);
}

function countInWindow(sorted, lo, hi) {
  return lowerBound(sorted, hi) - lowerBound(sorted, lo);
}

function insertSorted(sorted, t) {
  sorted.splice(lowerBound(sorted, t), 0, t);
}

/**
 * Split the melody's own pitch distribution into equal quarters.
 * Mapping across the raw min..max range instead piles most of a melody into
 * the middle two lanes, because melodies spend little time at their extremes.
 */
function laneThresholds(pitches, lanes) {
  const sorted = [...pitches].sort((a, b) => a - b);
  const th = [];
  for (let i = 1; i < lanes; i++) {
    th.push(sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * i) / lanes))]);
  }
  return th;
}

function laneForPitch(mid, thresholds) {
  let lane = 0;
  while (lane < thresholds.length && mid >= thresholds[lane]) lane++;
  return lane;
}

/**
 * Build a playable chart.
 * @param {object} song      song definition (for bpm/title)
 * @param {object} rendered  output of renderSong()
 * @param {string} diffId    'easy' | 'normal' | 'hard'
 */
export function buildChart(song, rendered, diffId) {
  const diff = difficultyById(diffId);
  const secPerBeat = rendered.secPerBeat;
  const duration = rendered.duration;

  const minGap = Math.max(diff.gapBeats * secPerBeat, diff.absMinGap);
  const laneGap = Math.max(diff.laneGapBeats * secPerBeat, diff.absLaneGap);

  // --- candidates, grouped by part, quantised to that part's grid --------
  const byPart = new Map();
  for (const part of diff.parts) byPart.set(part, []);

  // Each melodic part gets its own quantiles. Sharing one set would let the
  // arpeggio's pitch range decide where the melody's notes land.
  const pitchesByPart = new Map();
  for (const e of rendered.events) {
    if (!Number.isFinite(e.midi)) continue;
    if (!pitchesByPart.has(e.part)) pitchesByPart.set(e.part, []);
    pitchesByPart.get(e.part).push(e.midi);
  }
  const thresholdCache = new Map();
  const thresholdsFor = (part) => {
    if (!thresholdCache.has(part)) {
      const ps = pitchesByPart.get(part);
      thresholdCache.set(part, laneThresholds(ps && ps.length ? ps : [60, 64, 67, 72], diff.lanes));
    }
    return thresholdCache.get(part);
  };

  for (const e of rendered.events) {
    const bucket = byPart.get(e.part);
    if (!bucket) continue;
    const div = diff.grid[e.part] ?? 2;
    const k = (e.t / secPerBeat) * div;
    if (Math.abs(k - Math.round(k)) > 0.02) continue;
    bucket.push(e);
  }

  // --- greedy placement, highest-priority part first ---------------------
  const accepted = [];
  const allTimes = [];
  const laneTimes = Array.from({ length: diff.lanes }, () => []);
  const chordCount = new Map();

  let drumToggle = 0;
  let bias = 0; // alternates which side a displaced note slides towards

  const order = PART_PRIORITY.filter((p) => diff.parts.includes(p));
  for (const part of order) {
    for (const e of byPart.get(part) || []) {
      const t = e.t;
      const key = Math.round(t * 1000);
      const atSameTime = chordCount.get(key) || 0;

      if (atSameTime >= diff.maxChord) continue;
      if (atSameTime === 0 && nearest(allTimes, t) < minGap - EPS) continue;
      // Rolling density cap: the gaps alone let a continuous sixteenth part
      // fill every slot the melody leaves, which is unplayable.
      if (countInWindow(allTimes, t - 0.5, t + 0.5) >= diff.maxPerSecond) continue;

      let want;
      if (part === 'kick') want = drumToggle % 2 === 0 ? 0 : 3;
      else if (part === 'snare') want = drumToggle % 2 === 0 ? 1 : 2;
      else want = laneForPitch(e.midi, thresholdsFor(part));

      let lane = -1;
      for (let d = 0; d < diff.lanes && lane < 0; d++) {
        const cands = d === 0
          ? [want]
          : (bias % 2 === 0 ? [want - d, want + d] : [want + d, want - d]);
        for (const cand of cands) {
          if (cand < 0 || cand >= diff.lanes) continue;
          if (nearest(laneTimes[cand], t) < laneGap - EPS) continue;
          lane = cand;
          break;
        }
      }
      if (lane < 0) continue;
      if (lane !== want) bias++;

      accepted.push({ t, lane, part, midi: e.midi, beats: e.beats || 0, hold: 0 });
      insertSorted(allTimes, t);
      insertSorted(laneTimes[lane], t);
      chordCount.set(key, atSameTime + 1);
      if (part === 'kick' || part === 'snare') drumToggle++;
    }
  }

  // --- gap filler --------------------------------------------------------
  // Intros and breakdowns drop the melody entirely, which would leave ten
  // seconds of nothing to hit. Fill genuine holes only: a candidate is taken
  // just when no accepted note sits within `fillGap` of it.
  const fillGap = Math.max(diff.fillGapBeats * secPerBeat, diff.absFillGap);
  const pool = [];
  for (const e of rendered.events) {
    if (e.part !== 'bass' && e.part !== 'arp') continue;
    const k = e.t / secPerBeat;                   // quarter-note grid only
    if (Math.abs(k - Math.round(k)) > 0.02) continue;
    pool.push(e);
  }
  pool.sort((a, b) => a.t - b.t || (a.part === 'bass' ? -1 : 1));

  for (const e of pool) {
    const t = e.t;
    if (nearest(allTimes, t) < fillGap) continue;
    const want = laneForPitch(e.midi, thresholdsFor(e.part));
    let lane = -1;
    for (let d = 0; d < diff.lanes && lane < 0; d++) {
      for (const cand of d === 0 ? [want] : [want - d, want + d]) {
        if (cand < 0 || cand >= diff.lanes) continue;
        if (nearest(laneTimes[cand], t) < laneGap - EPS) continue;
        lane = cand;
        break;
      }
    }
    if (lane < 0) continue;
    accepted.push({ t, lane, part: e.part, midi: e.midi, beats: e.beats || 0, hold: 0, filler: true });
    insertSorted(allTimes, t);
    insertSorted(laneTimes[lane], t);
  }

  accepted.sort((a, b) => a.t - b.t || a.lane - b.lane);

  // --- hold notes --------------------------------------------------------
  // A sustained melody note only becomes a hold if its lane is free for the
  // duration. Filler notes that fall inside the window are removed to make
  // room: a hold you cannot physically sustain is worse than no hold.
  let notes = accepted;
  if (diff.holds) {
    const byLane = Array.from({ length: diff.lanes }, () => []);
    accepted.forEach((n, i) => byLane[n.lane].push(i));
    const dropped = new Set();

    for (const lane of byLane) {
      for (let k = 0; k < lane.length; k++) {
        const n = accepted[lane[k]];
        if (n.part !== 'lead' || n.beats < diff.holdMinBeats) continue;

        // the next melody note in this lane is a hard ceiling
        let ceiling = Infinity;
        for (let j = k + 1; j < lane.length; j++) {
          if (dropped.has(lane[j])) continue;
          if (accepted[lane[j]].part === 'lead') {
            ceiling = accepted[lane[j]].t - n.t - 0.16;
            break;
          }
        }
        const want = Math.min(n.beats * secPerBeat, 2.5, ceiling, duration - n.t - 0.1);
        if (want < 0.3) continue;

        const clears = [];
        for (let j = k + 1; j < lane.length; j++) {
          if (dropped.has(lane[j])) continue;
          const m = accepted[lane[j]];
          if (m.t > n.t + want + 0.16) break;
          if (m.part === 'lead') break;
          clears.push(lane[j]);
        }
        if (clears.length > 3) continue; // too much would have to go

        for (const idx of clears) dropped.add(idx);
        n.hold = want;
      }
    }
    if (dropped.size) notes = accepted.filter((_, i) => !dropped.has(i));
  }

  notes.forEach((n, i) => { n.id = i; });

  return {
    songId: song.id,
    difficulty: diff.id,
    notes,
    duration,
    secPerBeat,
    bpm: song.bpm,
    maxScore: rawScoreForPerfectRun(notes),
    stats: {
      count: notes.length,
      holds: notes.filter((n) => n.hold > 0).length,
      nps: duration > 0 ? notes.length / duration : 0,
    },
  };
}

/* =========================================================================
   Scoring

   A flat per-note value barely separates a clean run from a scrappy one, so
   the combo multiplies every note. Two players hitting the same notes with
   the same accuracy but different combo lengths end up far apart, which is
   the whole point of a rhythm game score.
   ========================================================================= */

export const JUDGE = {
  PERFECT: { id: 'PERFECT', value: 300, weight: 1.0,  life: 1.0,  window: 0.045, color: '#00e5ff' },
  GREAT:   { id: 'GREAT',   value: 200, weight: 0.72, life: 0.6,  window: 0.090, color: '#7bffb2' },
  GOOD:    { id: 'GOOD',    value: 100, weight: 0.36, life: 0.1,  window: 0.140, color: '#ffd166' },
  MISS:    { id: 'MISS',    value: 0,   weight: 0.0,  life: -6.0, window: 0.190, color: '#ff5d6c' },
};

/** Judgement windows in ascending order; MISS is the outer boundary. */
export const MISS_WINDOW = JUDGE.MISS.window;

export function judgeFor(errorSeconds) {
  const e = Math.abs(errorSeconds);
  if (e <= JUDGE.PERFECT.window) return JUDGE.PERFECT;
  if (e <= JUDGE.GREAT.window) return JUDGE.GREAT;
  if (e <= JUDGE.GOOD.window) return JUDGE.GOOD;
  return JUDGE.MISS;
}

/** Combo multiplier, 1.0 rising to 2.0 over the first 200 notes of a chain. */
export function comboMultiplier(combo) {
  return 1 + Math.min(combo, 200) / 200;
}

/** Value of one note at a given judgement and combo. */
export function noteValue(judge, combo) {
  return judge.value * comboMultiplier(combo);
}

/** What a flawless, unbroken run is worth — used to normalise to 1,000,000. */
function rawScoreForPerfectRun(notes) {
  let raw = 0;
  let combo = 0;
  for (const n of notes) {
    raw += noteValue(JUDGE.PERFECT, combo);
    combo++;
    if (n.hold > 0) {
      raw += JUDGE.PERFECT.value * 0.5 * comboMultiplier(combo);
    }
  }
  return raw || 1;
}

export const GRADES = [
  { min: 100,  letter: 'SSS', color: '#ffe6a7' },
  { min: 98,   letter: 'SS',  color: '#ffd166' },
  { min: 95,   letter: 'S',   color: '#ffb347' },
  { min: 90,   letter: 'A',   color: '#7bffb2' },
  { min: 80,   letter: 'B',   color: '#00e5ff' },
  { min: 70,   letter: 'C',   color: '#9d7bff' },
  { min: 50,   letter: 'D',   color: '#ff8fa3' },
  { min: -1,   letter: 'F',   color: '#ff5d6c' },
];

export function gradeFor(accuracyPercent) {
  return GRADES.find((g) => accuracyPercent >= g.min) || GRADES[GRADES.length - 1];
}
