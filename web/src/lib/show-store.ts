// Where the event clock's button presses are kept (Upstash Redis, one hash per run: show:live and show:rehearse),
// and who may press them. HSETNX means the first press wins when both people tap at once.
//
// Env vars:
//   CONTROL_CODES   the two operators, as "Name:code,Name:code". Codes need 8 characters or more.
//                   Until it's set, ADMIN_PASSWORD opens /control.
//   CONTROL_BRIEFS  optional: what happens in each challenge, four lines split by "|". Shown on /control only, never
//                   sent to anyone without a code (the repo is public and the challenges are a surprise).
import { env } from './rsvp-otp';
import { analyticsOn, obj, redis } from './visits';
import { EVENT } from './event';
import type { Marks, Run } from './show';

export const storeOn = analyticsOn;
const KEY = (run: Run) => `show:${run}`;

export async function marks(run: Run): Promise<Marks> {
  const [raw] = await redis([['HGETALL', KEY(run)]]);
  if (!Array.isArray(raw)) throw new Error('Redis: could not read the clock');
  const h = obj(raw), n = (k: string) => (h[k] ? Number(h[k]) : undefined);
  return { start: n('start'), hold: [0, 1, 2, 3].map((i) => n(`hold${i}`)), go: [0, 1, 2, 3].map((i) => n(`go${i}`)) };
}

/** Writes a moment once. False if it was already there. */
export async function mark(run: Run, field: string, time: number, who: string) {
  const [r] = await redis([['HSETNX', KEY(run), field, time], ['HSETNX', KEY(run), `${field}:by`, who]]);
  if (typeof r !== 'number') throw new Error('Redis: could not save the press');
  return r === 1;
}

/** Clears a run. The live one is kept under another name, so its times aren't lost. */
export async function clear(run: Run) {
  const [has] = await redis([['EXISTS', KEY(run)]]);
  if (typeof has !== 'number') throw new Error('Redis: could not reset');
  if (!has) return;
  const [r] = await redis([run === 'live' ? ['RENAME', KEY(run), `show:old:${Date.now()}`] : ['DEL', KEY(run)]]);
  if (r === null) throw new Error('Redis: could not reset');
}

const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
/** The operator's name for a code, or null */
export function operator(code: string | null): string | null {
  if (!code) return null;
  const list = (env('CONTROL_CODES') ?? '').split(',').map((x) => { const k = x.indexOf(':'); return [x.slice(0, k).trim(), x.slice(k + 1).trim()]; })
    .filter(([n, c]) => n && c.length >= 8);
  if (!list.length) { const a = env('ADMIN_PASSWORD'); return a && same(a, code) ? 'Admin' : null; }
  return list.find(([, c]) => same(c, code))?.[0] ?? null;
}
export const isAdmin = (code: unknown) => { const a = env('ADMIN_PASSWORD'); return !!a && same(a, String(code ?? '')); };
export const briefs = () => (env('CONTROL_BRIEFS') ?? '').split('|').map((s) => s.trim());

/** The real clock only starts on the day (Lagos time), so nobody can set it off while trying things out */
export const eventDay = () => `${EVENT.startUtc.slice(0, 4)}-${EVENT.startUtc.slice(4, 6)}-${EVENT.startUtc.slice(6, 8)}`;
export const isEventDay = (now = Date.now()) => new Date(now + 3600_000).toISOString().slice(0, 10) === eventDay();
