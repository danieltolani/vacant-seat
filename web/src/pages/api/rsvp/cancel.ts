// The cancel page (/cancel?t=…) uses this.
// GET ?t= → { name, seat, number, taken, capacity } or { already: true }
// POST { t } → takes the person off their seat (removes them from the seat's Resend segment), tells the team,
// logs a row in the Sheet. Nothing is cancelled by just opening the link: only the button on the page POSTs.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity } from '../../../lib/rsvp-seats';
import { dropSeatCache, findParticipant, resendSend } from '../../../lib/people';
import { teamAlert } from '../../../lib/alerts';
import { lagosNow, logRow } from '../../../lib/sheets';
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  try {
    const p = await findParticipant(key, url.searchParams.get('t') ?? '', true);
    if (!p) return json({ already: true });
    return json({ name: p.name, seat: p.seat.label, number: p.number, taken: Math.min(capacity(), p.seat.people.length), capacity: capacity() });
  } catch (e) { console.error('[rsvp/cancel]', (e as Error).message); return json({ error: "Couldn't load your spot. Try again." }, 502); }
};

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  const b = await request.json().catch(() => ({}));
  let p;
  try { p = await findParticipant(key, String(b.t ?? ''), true); }
  catch (e) { console.error('[rsvp/cancel]', (e as Error).message); return json({ error: "Couldn't cancel. Try again." }, 502); }
  if (!p) return json({ already: true });

  const r = await resendSend('DELETE', `/contacts/${encodeURIComponent(p.email)}/segments/${p.seat.segment}`, key);
  if (!r.ok) { console.error('[rsvp/cancel] Resend', r.status, await r.text().catch(() => '')); return json({ error: "Couldn't cancel. Try again." }, 502); }
  dropSeatCache();

  await Promise.all([
    teamAlert(`Cancelled: ${p.name}, ${p.seat.label}`, [`Nickname: ${p.name}`, `Email: ${p.email}`, `Seat: ${p.seat.label} (was number ${p.number})`, `Ticket: ${p.ticket}`, `Time (Lagos): ${lagosNow()}`], p.email),
    logRow('Cancellations', [lagosNow(), p.name, p.email, p.seat.label, p.number, p.ticket]),
  ]);
  return json({ ok: true, name: p.name, seat: p.seat.label, taken: Math.max(0, Math.min(capacity(), p.seat.people.length) - 1), capacity: capacity() });
};
