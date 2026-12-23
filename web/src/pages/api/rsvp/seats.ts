// GET → the public seat board: which seats are open, how many places are left, and the nicknames on each roll.
// Cached at the edge for 15 s so page views don't hit Resend's rate limit.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity, nextOpening, seatState } from '../../../lib/rsvp-seats';
export const prerender = false;

export const GET: APIRoute = async () => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  try {
    const cap = capacity();
    const opensIn = nextOpening();   // read before the seats, so an opening in between can't leave a locked copy in the cache
    const seats = (await seatState(key)).map((s) => ({
      id: s.id, label: s.label, open: s.open, opensAt: s.opensAt, capacity: cap,
      left: s.open ? Math.max(0, cap - s.people.length) : 0,
      names: s.people.slice(0, cap).map((p) => p.name),
    }));
    // never keep a copy past a planned opening, or people would see the seat locked for up to 75 s after it opens
    const untilOpen = Math.ceil((opensIn ?? Infinity) / 1000);
    const fresh = Math.min(15, untilOpen), stale = Math.max(0, Math.min(60, untilOpen - fresh));
    return new Response(JSON.stringify({ seats }), {
      headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=0, s-maxage=${fresh}, stale-while-revalidate=${stale}` },
    });
  } catch (e) {
    console.error('[rsvp/seats]', (e as Error).message);
    return json({ error: "Couldn't load seats." }, 502);
  }
};
