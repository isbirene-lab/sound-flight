import { getFlightAudio } from './rain-sound.js';

const recording = new URL('./assets/music/wintery-loop.mp3', import.meta.url);
const musicLevel = 0.36;
const sourceSeconds = 1953922 / 44100;

export function createFlightMusic(readFlightTime) {
  let decoding = null;
  let decodingContext = null;
  let voice = null;
  let generation = 0;

  function readBuffer(context) {
    if (decoding && context === decodingContext) return decoding;
    decodingContext = context;
    const request = fetch(recording).then(response => {
      if (!response.ok) throw new Error('Music request failed');
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data));
    decoding = request;
    request.catch(() => {
      if (decoding === request) decoding = null;
    });
    return request;
  }

  async function prepare() {
    try {
      const audio = await getFlightAudio();
      if (audio) await readBuffer(audio.context);
    } catch {
      // A subsequent flight can retry an unavailable recording.
    }
  }

  function stop() {
    generation++;
    if (!voice) return;
    const { source, fade, startedAt } = voice;
    voice = null;
    const now = source.context.currentTime;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setValueAtTime(Math.min(1, Math.max(0, (now - startedAt) / 0.08)), now);
    fade.gain.linearRampToValueAtTime(0, now + 0.035);
    source.stop(now + 0.04);
  }

  async function start(elapsed = 0) {
    stop();
    const ticket = generation;
    const requestedAt = performance.now();
    try {
      const audio = await getFlightAudio();
      if (!audio || ticket !== generation) return;
      const { context, bus } = audio;
      const buffer = await readBuffer(context);
      if (ticket !== generation || context.state !== 'running' || document.hidden) return;

      const source = context.createBufferSource();
      const bed = context.createGain();
      const fade = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      // Decoders differ in how they report MP3 frame padding at the end.
      source.loopEnd = Math.min(sourceSeconds, buffer.duration);
      source.connect(bed).connect(fade).connect(bus);
      bed.gain.value = musicLevel;
      const now = context.currentTime;
      fade.gain.setValueAtTime(0, now);
      fade.gain.linearRampToValueAtTime(1, now + 0.08);
      source.onended = () => {
        source.disconnect();
        bed.disconnect();
        fade.disconnect();
      };
      // If decoding finishes after takeoff, join at the current simulation
      // time. The same clock is frozen on pause and reset on a new flight.
      const position = readFlightTime ? readFlightTime() : elapsed + (performance.now() - requestedAt) / 1000;
      source.start(now, Math.max(0, position) % source.loopEnd);
      voice = { source, bed, fade, startedAt: now };
    } catch {
      // Flight controls and the shared instrument bus work without the bed.
    }
  }

  function duck() {
    if (!voice) return;
    const { source, bed } = voice;
    const now = source.context.currentTime;
    // Give each ornament or newly connected wire a brief pocket in the mix.
    // setTargetAtTime keeps overlapping pickups from chopping the accompaniment.
    if (typeof bed.gain.cancelAndHoldAtTime === 'function') {
      bed.gain.cancelAndHoldAtTime(now);
    } else {
      bed.gain.cancelScheduledValues(now);
      bed.gain.setValueAtTime(bed.gain.value, now);
    }
    bed.gain.setTargetAtTime(0.21, now, 0.018);
    bed.gain.setTargetAtTime(musicLevel, now + 0.12, 0.10);
  }

  return { prepare, start, stop, duck };
}
