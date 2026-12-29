// Admin: GET → every seat with names + emails, plus the guest list; POST { open: 'b' } or { close: 'b' } → opens or closes that seat
// (closing only stops new sign-ups; the people on it stay).
// DELETE { seat, email } → takes one person off a seat; { seat, all: true } → empties that seat; { all: true } → empties
// every seat; { guest: email } → takes one person off the guest list. Nobody is emailed about it.
// Needs the header x-admin-key to match the ADMIN_PASSWORD env var.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity, seatState, setSeat } from '../../../lib/rsvp-seats';
import { setWatching, watchers } from '../../../lib/live';
import { dropSeatCache, guestList, guestSegment, resendSend } from '../../../lib/people';
export const prerender = false;

// the guest list, each person marked with whether they're watching online
async function guestsNow(key: string) {
  const [gl, online] = await Promise.all([
    guestList(key).catch(() => ({ guests: [] as { email: string; at: string }[] })),
    watchers().catch(() => new Set<string>()),
  ]);
  return gl.guests.map((g) => ({ ...g, stream: online.has(g.email.toLowerCase()) }));
}

function guard(request: Request) {
  const pass = env('ADMIN_PASSWORD'), key = env('RESEND_API_KEY');
  if (!pass || !key) return { error: json({ error: 'Set ADMIN_PASSWORD and RESEND_API_KEY in Vercel first.' }, 503) };
  if (request.headers.get('x-admin-key') !== pass) return { error: json({ error: 'Wrong password.' }, 401) };
  return { key };
}

export const GET: APIRoute = async ({ request }) => {
  const g = guard(request); if (g.error) return g.error;
  try {
    const [seats, guests] = await Promise.all([seatState(g.key!), guestsNow(g.key!)]);
    return json({ capacity: capacity(), seats, guests });
  }
  catch (e) { console.error('[rsvp/admin]', (e as Error).message); return json({ error: "Couldn't load seats." }, 502); }
};

export const POST: APIRoute = async ({ request }) => {
  const g = guard(request); if (g.error) return g.error;
  const b = await request.json().catch(() => ({}));
  try { await setSeat(g.key!, String(b.close ?? b.open ?? ''), !b.close); dropSeatCache(); return json({ ok: true, capacity: capacity(), seats: await seatState(g.key!) }); }
  catch (e) { console.error('[rsvp/admin]', (e as Error).message); return json({ error: `Couldn't ${b.close ? 'close' : 'open'} that seat.` }, 502); }
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const DELETE: APIRoute = async ({ request }) => {
  const g = guard(request); if (g.error) return g.error;
  const key = g.key!;
  const b = await request.json().catch(() => ({}));
  try {
    const jobs: { email: string; segment: string }[] = [];
    if (b.guest) {
      jobs.push({ email: String(b.guest), segment: await guestSegment(key) });
    } else {
      const seats = await seatState(key);
      const pick = b.seat ? seats.filter((s) => s.id === String(b.seat)) : b.all ? seats : [];
      if (!pick.length) return json({ error: 'Pick a seat.' }, 400);
      for (const s of pick) {
        if (!s.segment) continue;
        const people = b.email ? s.people.filter((p) => p.email.toLowerCase() === String(b.email).toLowerCase()) : b.all ? s.people : [];
        people.forEach((p) => jobs.push({ email: p.email, segment: s.segment! }));
      }
    }
    let removed = 0;
    for (const j of jobs) {                       // one at a time: Resend allows ~2 requests a second
      const r = await resendSend('DELETE', `/contacts/${encodeURIComponent(j.email)}/segments/${j.segment}`, key);
      if (r.ok || r.status === 404) removed++; else console.error('[rsvp/admin] remove', r.status, await r.text().catch(() => ''));
      if (jobs.length > 1) await wait(550);
    }
    dropSeatCache();
    if (b.guest && removed) await setWatching(String(b.guest), false).catch(() => {});
    const [seats, guests] = await Promise.all([seatState(key), guestsNow(key)]);
    return json({ ok: true, removed, failed: jobs.length - removed, capacity: capacity(), seats, guests });
  } catch (e) { console.error('[rsvp/admin]', (e as Error).message); return json({ error: "Couldn't remove them. Try again." }, 502); }
};
