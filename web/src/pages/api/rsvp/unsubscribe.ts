// POST ?t=… (one-click, from the email app's own Unsubscribe button) or POST { t } (from /unsubscribe)
// → marks the Resend contact unsubscribed, so no more emails go to them. For someone on a seat this also
// frees their spot (unsubscribed contacts are left out of the seat lists).
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { dropSeatCache, findGuest, findParticipant, resendSend } from '../../../lib/people';
import { setWatching } from '../../../lib/live';
import { teamAlert } from '../../../lib/alerts';
import { lagosNow, logRow } from '../../../lib/sheets';
export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  const b = await request.clone().json().catch(() => ({}));
  const t = String(url.searchParams.get('t') ?? b.t ?? '');
  try {
    const p = await findParticipant(key, t, true);
    const g = p ? null : await findGuest(key, t);
    const email = p?.email ?? g?.email;
    if (!email) return json({ ok: true, already: true });
    const r = await resendSend('PATCH', `/contacts/${encodeURIComponent(email)}`, key, { unsubscribed: true });
    if (!r.ok) { console.error('[rsvp/unsubscribe] Resend', r.status, await r.text().catch(() => '')); return json({ error: "Couldn't unsubscribe. Try again." }, 502); }
    dropSeatCache();
    await setWatching(email, false).catch(() => {});
    const who = p ? `${p.name}, ${p.seat.label}` : `guest ${g!.ticket}`;
    await Promise.all([
      teamAlert(`Unsubscribed: ${who}`, [`Email: ${email}`, p ? `Their spot on ${p.seat.label} is now open.` : 'Guest list.', `Time (Lagos): ${lagosNow()}`]),
      logRow('Unsubscribes', [lagosNow(), email, p ? p.seat.label : 'Guest']),
    ]);
    return json({ ok: true });
  } catch (e) { console.error('[rsvp/unsubscribe]', (e as Error).message); return json({ error: "Couldn't unsubscribe. Try again." }, 502); }
};
