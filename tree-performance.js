// A beat is shared by the sound engine and the canvas. The order comes from
// the printed branches, including the individual cables spliced into a row.
export function arrangeTree(record, scoreRows) {
  const beats = [];
  let position = 0, previousStamp = null;
  for (const [rowIndex, {noteIndices, wireIndices}] of scoreRows.entries()) {
    const count = Math.max(noteIndices.length, wireIndices.length);
    const row = Array.from({length: count}, () => ({rowIndex, noteIndex: null, wireIndex: null}));
    // Put the first note and first cable on the same beat. Spread the rest
    // across the row so every ornament and every completed wire plays once.
    for (const [slot, index] of noteIndices.entries()) {
      row[Math.floor(slot * count / noteIndices.length)].noteIndex = index;
    }
    for (const [slot, index] of wireIndices.entries()) {
      row[Math.floor(slot * count / wireIndices.length)].wireIndex = index;
    }
    for (const beat of row) {
      const stamp = beat.noteIndex !== null ? record.notes[beat.noteIndex].t : record.lights[beat.wireIndex].t;
      if (previousStamp !== null) position += Math.min(.46, .18 + Math.abs(stamp - previousStamp) * .16);
      previousStamp = stamp;
      beats.push({...beat, t: position});
    }
  }
  const scale = Math.min(1, 10.25 / Math.max(1, position));
  for (const beat of beats) beat.t = .10 + beat.t * scale;
  return {beats, duration: beats.length ? beats.at(-1).t + 1.05 : 0};
}
