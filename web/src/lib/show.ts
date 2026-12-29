// The event clock: four one-hour challenges on one four-hour clock that never pauses.
// Nothing "runs" on the server. It only stores the moments someone pressed something (start, hold, go), and every
// screen works out where the show is from those moments and the time. So two phones and the TV always agree, and a
// phone that dies or loses its connection can't stop the clock.
//
//   hour i:  |-- 7s warning --|------------ 45 min task ------------|--- interlude + chair swap ---|
//            |-- 7s warning --| HELD… |------------ 45 min task ------------|------ interlude -----|
//
// Holding never moves the hour: the interlude gets shorter instead. A held task starts by itself at the last moment
// it can still finish inside its hour.
export const CHALLENGES = ['The Final Feast', 'The God Father', 'We Are Nepo or Nothing', 'The Leaders of Today'];

export type Run = 'live' | 'rehearse';
export type Marks = { start?: number; hold: (number | undefined)[]; go: (number | undefined)[] };
export type Config = { hour: number; task: number; warn: number };
const MIN = 60_000;
/** The real thing, and a rehearsal 20 times faster (the 7 seconds stay 7 seconds, to practise the reaction) */
export const CONFIG: Record<Run, Config> = {
  live: { hour: 60 * MIN, task: 45 * MIN, warn: 7000 },
  rehearse: { hour: 3 * MIN, task: 2.25 * MIN, warn: 7000 },
};

export type Phase = 'idle' | 'warn' | 'held' | 'task' | 'break' | 'done';
export type Now = {
  phase: Phase; i: number;
  overall: number;      // time since Start, up to the full four hours
  total: number;
  hourStart: number; hourEnd: number;
  latest: number;       // the last moment this hour's task can start
  taskStart: number; taskEnd: number;
  from: number; to: number;   // the current phase, for progress bars
};

export function at(m: Marks, now: number, c: Config): Now {
  const total = c.hour * CHALLENGES.length, start = m.start;
  if (!start) return { phase: 'idle', i: 0, overall: 0, total, hourStart: 0, hourEnd: 0, latest: 0, taskStart: 0, taskEnd: 0, from: 0, to: 0 };
  const el = Math.max(0, now - start), done = el >= total;
  const i = Math.min(CHALLENGES.length - 1, Math.floor(el / c.hour));
  const hourStart = start + i * c.hour, hourEnd = hourStart + c.hour, latest = hourEnd - c.task, warnEnd = hourStart + c.warn;
  const held = m.hold[i] != null;   // != also covers null, which is what a missing press becomes on its way here as JSON
  const taskStart = held ? Math.min(m.go[i] ?? latest, latest) : warnEnd, taskEnd = taskStart + c.task;
  const base = { i, overall: Math.min(el, total), total, hourStart, hourEnd, latest, taskStart, taskEnd };
  if (done) return { ...base, phase: 'done', from: hourEnd, to: hourEnd };
  if (now < taskStart) return held ? { ...base, phase: 'held', from: m.hold[i]!, to: latest } : { ...base, phase: 'warn', from: hourStart, to: warnEnd };
  if (now < taskEnd) return { ...base, phase: 'task', from: taskStart, to: taskEnd };
  return { ...base, phase: 'break', from: taskEnd, to: hourEnd };
}

const two = (n: number) => String(n).padStart(2, '0');
export const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
export const ms = (v: number) => { const s = Math.max(0, Math.floor(v / 1000)); return `${two(Math.floor(s / 60))}:${two(s % 60)}`; };
/** Countdowns round up, so they show 45:00 at the start and only reach 00:00 at the end */
export const left = (v: number) => Math.ceil(Math.max(0, v) / 1000) * 1000;
