/* =========================================================================
   audio.js — the whole soundtrack, synthesized at run time.
   There is not a single audio file in this project: every kick, pad and lead
   note below is built from oscillators and a noise buffer, which is also why
   the charts can never drift out of sync with the music.
   ========================================================================= */

/** MIDI note number -> frequency in Hz. */
export function mtof(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'A4' / 'F#3' / 'Bb5' -> MIDI note number. */
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name.trim());
  if (!m) throw new Error(`bad note name: ${name}`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + NOTE_OFFSETS[m[1]] + accidental;
}

const SCHED_INTERVAL_MS = 25;   // how often the scheduler wakes
const SCHED_LOOKAHEAD_S = 0.12; // how far past "now" it schedules

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicVolume = 0.7;
    this.sfxVolume = 0.5;

    this._timer = null;
    this._events = null;
    this._index = 0;
    this._startTime = 0;
    this._voices = [];
  }

  /* ------------------------------------------------------------- lifecycle */

  /** Must be called from a user gesture on most browsers. */
  async init() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('Web Audio is not available in this browser.');
      this.ctx = new Ctx({ latencyHint: 'interactive' });

      // master -> soft limiter -> out, so stacked voices never clip.
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -8;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 9;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.2;
      this.limiter.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;
      this.sfxBus.gain.value = this.sfxVolume;
      this.musicBus.connect(this.limiter);
      this.sfxBus.connect(this.limiter);

      // A little stereo width on the music bus via a short delay on one side.
      this.noise = this._makeNoise(2);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.ready = this.ctx.state === 'running';
    return this.ready;
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  /**
   * Seconds between a sample being handed to the output and being audible.
   * The clock the game draws against has to subtract this, otherwise every
   * note is drawn early by a whole buffer.
   */
  get latency() {
    if (!this.ctx) return 0;
    const l = Number.isFinite(this.ctx.outputLatency) && this.ctx.outputLatency > 0
      ? this.ctx.outputLatency
      : this.ctx.baseLatency || 0;
    return Math.min(Math.max(l, 0), 0.25);
  }

  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(v, this.now, 0.02);
  }

  setSfxVolume(v) {
    this.sfxVolume = v;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(v, this.now, 0.02);
  }

  _makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // a touch of brown, less harsh
      data[i] = white * 0.7 + last * 1.6;
    }
    return buf;
  }

  /* ---------------------------------------------------------------- voices */

  _track(node) {
    this._voices.push(node);
    if (this._voices.length > 400) this._voices.splice(0, 200);
  }

  _noiseSource(time) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    src.start(time, Math.random() * 1.5);
    this._track(src);
    return src;
  }

  /** Standard exponential ADSR on a gain node; returns the time it goes silent. */
  _adsr(gain, t, { peak = 1, a = 0.006, d = 0.09, s = 0.6, r = 0.12, dur = 0.2 }) {
    const g = gain.gain;
    const floor = 0.0001;
    const top = Math.max(peak, 0.0002);
    const sus = Math.max(peak * s, 0.0002);
    const body = Math.max(dur, a + d + 0.01);
    g.setValueAtTime(floor, t);
    g.exponentialRampToValueAtTime(top, t + a);
    g.exponentialRampToValueAtTime(sus, t + a + d);
    g.setValueAtTime(sus, t + body);
    g.exponentialRampToValueAtTime(floor, t + body + r);
    return t + body + r + 0.02;
  }

  _osc(type, freq, time, detuneCents = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    if (detuneCents) o.detune.value = detuneCents;
    o.start(time);
    this._track(o);
    return o;
  }

  /** Bright detuned-saw lead — the part the charts are cut from. */
  lead(time, note, dur, gain = 0.22) {
    const f = mtof(note);
    const amp = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 7;
    filt.frequency.setValueAtTime(Math.min(f * 9, 7000), time);
    filt.frequency.exponentialRampToValueAtTime(Math.min(f * 3.2, 3200), time + dur * 0.9 + 0.05);

    const end = this._adsr(amp, time, { peak: gain, a: 0.008, d: 0.12, s: 0.62, r: 0.17, dur });
    filt.connect(amp).connect(this.musicBus);
    for (const cents of [-7, 7]) {
      const o = this._osc('sawtooth', f, time, cents);
      o.connect(filt);
      o.stop(end);
    }
    const shimmer = this._osc('square', f * 2, time, 4);
    const shimmerGain = this.ctx.createGain();
    shimmerGain.gain.value = 0.16;
    shimmer.connect(shimmerGain).connect(filt);
    shimmer.stop(end);
    return end;
  }

  /** Short plucked blip used for arpeggios. */
  pluck(time, note, dur, gain = 0.13) {
    const f = mtof(note);
    const amp = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 3;
    filt.frequency.setValueAtTime(Math.min(f * 11, 8500), time);
    filt.frequency.exponentialRampToValueAtTime(Math.min(f * 2.2, 2200), time + 0.16);
    const end = this._adsr(amp, time, { peak: gain, a: 0.002, d: 0.1, s: 0.14, r: 0.09, dur: Math.min(dur, 0.22) });
    filt.connect(amp).connect(this.musicBus);
    const o = this._osc('triangle', f, time);
    const o2 = this._osc('sawtooth', f, time, 9);
    const o2g = this.ctx.createGain();
    o2g.gain.value = 0.5;
    o.connect(filt);
    o2.connect(o2g).connect(filt);
    o.stop(end); o2.stop(end);
    return end;
  }

  /** Saw bass with a sine sub underneath. */
  bass(time, note, dur, gain = 0.3) {
    const f = mtof(note);
    const amp = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 9;
    filt.frequency.setValueAtTime(Math.min(f * 7, 2400), time);
    filt.frequency.exponentialRampToValueAtTime(Math.max(f * 1.6, 90), time + Math.min(dur, 0.5));
    const end = this._adsr(amp, time, { peak: gain, a: 0.004, d: 0.11, s: 0.5, r: 0.07, dur });
    filt.connect(amp).connect(this.musicBus);
    const saw = this._osc('sawtooth', f, time);
    saw.connect(filt);
    saw.stop(end);
    const sub = this._osc('sine', f / 2, time);
    const subG = this.ctx.createGain();
    subG.gain.value = 0.85;
    sub.connect(subG).connect(amp);
    sub.stop(end);
    return end;
  }

  /** Wide slow pad, three detuned saws. */
  pad(time, note, dur, gain = 0.085) {
    const f = mtof(note);
    const amp = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = Math.min(f * 5, 1800);
    filt.Q.value = 1;
    const end = this._adsr(amp, time, { peak: gain, a: 0.35, d: 0.3, s: 0.85, r: 0.7, dur });
    filt.connect(amp).connect(this.musicBus);
    for (const cents of [-11, 0, 11]) {
      const o = this._osc('sawtooth', f, time, cents);
      o.connect(filt);
      o.stop(end);
    }
    return end;
  }

  kick(time, gain = 0.82) {
    const amp = this.ctx.createGain();
    amp.connect(this.musicBus);
    const o = this._osc('sine', 150, time);
    o.frequency.setValueAtTime(150, time);
    o.frequency.exponentialRampToValueAtTime(44, time + 0.11);
    const g = amp.gain;
    g.setValueAtTime(0.0001, time);
    g.exponentialRampToValueAtTime(gain, time + 0.004);
    g.exponentialRampToValueAtTime(0.0001, time + 0.34);
    o.connect(amp);
    o.stop(time + 0.38);

    // click transient so it cuts through on small speakers
    const click = this._noiseSource(time);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(gain * 0.22, time);
    cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.025);
    click.connect(hp).connect(cg).connect(this.musicBus);
    click.stop(time + 0.05);
  }

  snare(time, gain = 0.42) {
    const src = this._noiseSource(time);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
    src.connect(bp).connect(g).connect(this.musicBus);
    src.stop(time + 0.22);

    const body = this._osc('triangle', 190, time);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(gain * 0.55, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    body.connect(bg).connect(this.musicBus);
    body.stop(time + 0.12);
  }

  hat(time, gain = 0.17, open = false) {
    const src = this._noiseSource(time);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7800;
    const g = this.ctx.createGain();
    const tail = open ? 0.26 : 0.045;
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + tail);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.stop(time + tail + 0.03);
  }

  crash(time, gain = 0.3) {
    const src = this._noiseSource(time);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 1.3);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.stop(time + 1.4);
  }

  /* ------------------------------------------------------------------ sfx */

  /** Short click played on a successful hit, pitched by judgement quality. */
  hitSfx(quality = 0) {
    if (!this.ready || this.sfxVolume <= 0) return;
    const t = this.now + 0.001;
    const src = this._noiseSource(t);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600 + quality * 900;
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.stop(t + 0.06);

    const o = this._osc('sine', 900 + quality * 340, t);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.22, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o.connect(og).connect(this.sfxBus);
    o.stop(t + 0.06);
  }

  /** Dull thud on a miss. */
  missSfx() {
    if (!this.ready || this.sfxVolume <= 0) return;
    const t = this.now + 0.001;
    const o = this._osc('sine', 150, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(this.sfxBus);
    o.stop(t + 0.16);
  }

  /** Metronome tick used by the calibration screen. */
  tick(time, accent = false) {
    const o = this._osc('square', accent ? 1400 : 950, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.3 : 0.2, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    o.connect(g).connect(this.sfxBus);
    o.stop(time + 0.08);
  }

  /* ------------------------------------------------------------ timeline */

  /**
   * Play a sorted list of {t, part, midi, dur, gain} events.
   * `startTime` is the audio-clock time that corresponds to t = 0;
   * `from` lets a paused run resume part-way through.
   */
  playTimeline(events, startTime, from = 0) {
    this.stopTimeline(false);
    this._events = events;
    this._startTime = startTime;
    this._index = 0;
    while (this._index < events.length && events[this._index].t < from) this._index++;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicVolume, this.now, 0.01);
    this._timer = setInterval(() => this._pump(), SCHED_INTERVAL_MS);
    this._pump();
  }

  _pump() {
    if (!this._events) return;
    const horizon = this.now + SCHED_LOOKAHEAD_S - this._startTime;
    while (this._index < this._events.length && this._events[this._index].t <= horizon) {
      const e = this._events[this._index++];
      const when = Math.max(this._startTime + e.t, this.now + 0.002);
      try {
        this._fire(e, when);
      } catch {
        /* a dropped voice must never take the run down */
      }
    }
  }

  _fire(e, when) {
    switch (e.part) {
      case 'lead':  this.lead(when, e.midi, e.dur, e.gain ?? 0.22); break;
      case 'arp':   this.pluck(when, e.midi, e.dur, e.gain ?? 0.12); break;
      case 'bass':  this.bass(when, e.midi, e.dur, e.gain ?? 0.3); break;
      case 'pad':   this.pad(when, e.midi, e.dur, e.gain ?? 0.085); break;
      case 'kick':  this.kick(when, e.gain ?? 0.82); break;
      case 'snare': this.snare(when, e.gain ?? 0.42); break;
      case 'hat':   this.hat(when, e.gain ?? 0.17, !!e.open); break;
      case 'crash': this.crash(when, e.gain ?? 0.3); break;
      default: break;
    }
  }

  /** Stop the scheduler and silence anything already queued. */
  stopTimeline(fade = true) {
    if (this._timer !== null) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._events = null;
    if (!this.ctx) return;
    const t = this.now;
    if (fade && this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(t);
      this.musicBus.gain.setTargetAtTime(0.0001, t, 0.015);
    }
    for (const v of this._voices) {
      try { v.stop(t + (fade ? 0.06 : 0)); } catch { /* already stopped */ }
    }
    this._voices.length = 0;
  }
}
