// GET ?t=<person token> → the live seat row PNG for the "You're in" email.
// Drawn fresh on every open (no caching), so the row fills up as more people join.
// Gmail and Apple Mail may keep their own copy for a while; that's on their side.
import type { APIRoute } from 'astro';
import { env } from '../../../lib/rsvp-otp';
import { capacity } from '../../../lib/rsvp-seats';
import { findParticipant } from '../../../lib/people';
import { seatRowPNG } from '../../../lib/seat-row-png';
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const key = env('RESEND_API_KEY'), cap = capacity();
  let taken = 0, me = 0;
  if (key) {
    try {
      const p = await findParticipant(key, url.searchParams.get('t') ?? '');
      if (p) { taken = Math.min(cap, p.seat.people.length); me = p.number; }
    } catch (e) { console.error('[seat-row]', (e as Error).message); }
  }
  return new Response(seatRowPNG(taken, me, cap), {
    headers: { 'content-type': 'image/png', 'cache-control': 'no-cache, no-store, must-revalidate, max-age=0', expires: '0', pragma: 'no-cache' },
  });
};
