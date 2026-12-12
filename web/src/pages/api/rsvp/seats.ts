// GET → the public seat board: which seats are open, how many places are left, and the nicknames on each roll.
// Cached at the edge for 15 s so page views don't hit Resend's rate limit.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity, seatState } from '../../../lib/rsvp-seats';
export const prerender = false;

export const GET: APIRoute = async () => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  try {
    const cap = capacity();
    const seats = (await seatState(key)).map((s) => ({
      id: s.id, label: s.label, open: s.open, capacity: cap,
      left: s.open ? Math.max(0, cap - s.people.length) : 0,
      names: s.people.slice(0, cap).map((p) => p.name),
    }));
    return new Response(JSON.stringify({ seats }), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=0, s-maxage=15, stale-while-revalidate=60' },
    });
  } catch (e) {
    console.error('[rsvp/seats]', (e as Error).message);
    return json({ error: "Couldn't load seats." }, 502);
  }
};
