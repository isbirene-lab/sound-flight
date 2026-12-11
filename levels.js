// One continuous winter flight. Times are active seconds, excluding pauses.
export const FLIGHT_TIME = 60;
export const MAX_HEARTS = 5;
export const PHASES = [
  { number: 1, name: '첫눈', start: 0, interval: 1.85, warning: .94, fall: 186, rowGap: 140 },
  { number: 2, name: '눈바람', start: 15, interval: 1.43, warning: .86, fall: 213, rowGap: 122 },
  { number: 3, name: '눈보라', start: 40, interval: 1.15, warning: .79, fall: 239, rowGap: 109 },
];

export function weatherAt(seconds) {
  if (seconds >= PHASES[2].start) return PHASES[2];
  if (seconds >= PHASES[1].start) return PHASES[1];
  return PHASES[0];
}
