// The event clock behind /control and /screen (rules in lib/show.ts).
// GET ?run=live|rehearse → { now, marks }. Open to anyone, because the TV reads it: it only holds times.
//   With a valid x-control-code header it also gives { operator, briefs, today }.
// POST { run, action: 'start' | 'hold' | 'go' | 'reset', i } + x-control-code.
//   Every rule is checked here, so an old tab or a second phone can't break the order:
//     start  once per run, and only on the event day for the live one
//     hold   only during the 7 second warning of the challenge that's on now
//     go     only while that challenge is on hold
//     reset  any operator for a rehearsal; the live clock needs the admin password as well
import type { APIRoute } from 'astro';
import { json } from '../../../lib/rsvp-otp';
import { at, CONFIG, type Run } from '../../../lib/show';
import { briefs, clear, isAdmin, isEventDay, mark, marks, operator, storeOn } from '../../../lib/show-store';
export const prerender = false;

const GRACE = 1500;   // a hold tapped in the last instant still counts after its trip to the server
const runOf = (x: unknown): Run => (x === 'rehearse' ? 'rehearse' : 'live');
const fail = (e: unknown) => { console.error('[rsvp/control]', (e as Error).message); return json({ error: "Couldn't reach the clock. Try again." }, 502); };

export const GET: APIRoute = async ({ request, url }) => {
  if (!storeOn()) return json({ error: 'Connect Upstash for Redis in Vercel → Storage first.' }, 503);
  const code = request.headers.get('x-control-code'), who = operator(code);
  if (code && !who) return json({ error: "That code isn't right." }, 401);
  try {
    const m = await marks(runOf(url.searchParams.get('run')));
    return json({ now: Date.now(), marks: m, ...(who ? { operator: who, briefs: briefs(), today: isEventDay() } : {}) });
  } catch (e) { return fail(e); }
};

export const POST: APIRoute = async ({ request }) => {
  if (!storeOn()) return json({ error: 'Connect Upstash for Redis in Vercel → Storage first.' }, 503);
  const who = operator(request.headers.get('x-control-code'));
  if (!who) return json({ error: "That code isn't right." }, 401);
  const b = await request.json().catch(() => ({}));
  const run = runOf(b.run), c = CONFIG[run], i = Number(b.i);
  try {
    const m = await marks(run), now = Date.now(), s = at(m, now, c);
    const no = async (error: string) => json({ error, now: Date.now(), marks: await marks(run) }, 409);

    if (b.action === 'start') {
      if (m.start) return no('The clock has already started.');
      if (run === 'live' && !isEventDay(now)) return no('The real clock only starts on Saturday 9 January. Use the rehearsal to practise.');
      await mark(run, 'start', now, who);
    } else if (b.action === 'hold') {
      const warnEnd = s.hourStart + c.warn;
      if (s.phase === 'held' && s.i === i) { /* the other person got there first: same result */ }
      else if (s.i !== i || !m.start || m.go[i] || now > warnEnd + GRACE) return no("Too late to hold, the task has started.");
      else await mark(run, `hold${i}`, Math.min(now, warnEnd - 1), who);
    } else if (b.action === 'go') {
      if (s.phase === 'task' && s.i === i) { /* already going */ }
      else if (s.phase !== 'held' || s.i !== i) return no("This challenge isn't on hold.");
      else await mark(run, `go${i}`, now, who);
    } else if (b.action === 'reset') {
      if (run === 'live' && !isAdmin(b.admin)) return json({ error: 'The live clock needs the admin password to reset.' }, 403);
      await clear(run);
    } else return json({ error: 'Unknown action.' }, 400);

    return json({ ok: true, now: Date.now(), marks: await marks(run) });
  } catch (e) { return fail(e); }
};
