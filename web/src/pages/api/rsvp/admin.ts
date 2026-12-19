// Admin: GET → every seat with names + emails, plus the guest list; POST { open: 'b' } → opens that seat.
// Needs the header x-admin-key to match the ADMIN_PASSWORD env var.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity, openSeat, seatState } from '../../../lib/rsvp-seats';
import { guestList } from '../../../lib/people';
export const prerender = false;

function guard(request: Request) {
  const pass = env('ADMIN_PASSWORD'), key = env('RESEND_API_KEY');
  if (!pass || !key) return { error: json({ error: 'Set ADMIN_PASSWORD and RESEND_API_KEY in Vercel first.' }, 503) };
  if (request.headers.get('x-admin-key') !== pass) return { error: json({ error: 'Wrong password.' }, 401) };
  return { key };
}

export const GET: APIRoute = async ({ request }) => {
  const g = guard(request); if (g.error) return g.error;
  try {
    const [seats, gl] = await Promise.all([seatState(g.key!), guestList(g.key!).catch(() => ({ guests: [] as { email: string; at: string }[] }))]);
    return json({ capacity: capacity(), seats, guests: gl.guests });
  }
  catch (e) { console.error('[rsvp/admin]', (e as Error).message); return json({ error: "Couldn't load seats." }, 502); }
};

export const POST: APIRoute = async ({ request }) => {
  const g = guard(request); if (g.error) return g.error;
  const b = await request.json().catch(() => ({}));
  try { await openSeat(g.key!, String(b.open ?? '')); return json({ ok: true, capacity: capacity(), seats: await seatState(g.key!) }); }
  catch (e) { console.error('[rsvp/admin]', (e as Error).message); return json({ error: "Couldn't open that seat." }, 502); }
};
