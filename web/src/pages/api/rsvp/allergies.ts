// The allergy form (/allergies?t=…) uses this.
// GET ?t= → { name, seat } for the person (so the form is filled in for them)
// POST { t, picks: string[], note } → a row in the Sheet's "Allergies" tab + an instant team email.
// The team email only says someone sent the form and links to the Sheet; the details stay in the Sheet.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { findParticipant } from '../../../lib/people';
import { teamAlert } from '../../../lib/alerts';
import { lagosNow, logRow, sheetUrl } from '../../../lib/sheets';
export const prerender = false;

const CHOICES = ['Nuts', 'Shellfish', 'Fish', 'Eggs', 'Dairy', 'Gluten', 'Something else'];

export const GET: APIRoute = async ({ url }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  try {
    const p = await findParticipant(key, url.searchParams.get('t') ?? '');
    if (!p) return json({ error: "We couldn't find your spot. Open the link in your email again." }, 404);
    return json({ name: p.name, seat: p.seat.label, choices: CHOICES });
  } catch (e) { console.error('[rsvp/allergies]', (e as Error).message); return json({ error: "Couldn't load the form. Try again." }, 502); }
};

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  const b = await request.json().catch(() => ({}));
  const picks = (Array.isArray(b.picks) ? b.picks : []).map(String).filter((x: string) => CHOICES.includes(x));
  const note = String(b.note ?? '').trim().slice(0, 1000);
  if (!picks.length && !note) return json({ error: 'Tap one, or write something in the box.' }, 400);
  let p;
  try { p = await findParticipant(key, String(b.t ?? '')); }
  catch (e) { console.error('[rsvp/allergies]', (e as Error).message); return json({ error: "Couldn't send. Try again." }, 502); }
  if (!p) return json({ error: "We couldn't find your spot. Open the link in your email again." }, 404);

  const saved = await logRow('Allergies', [lagosNow(), p.name, p.email, p.seat.label, p.ticket, picks.join(', '), note]);
  if (!saved && sheetUrl()) return json({ error: "Couldn't send. Try again." }, 502);
  // No Sheet set up yet: put the details in the team email so nothing is lost.
  await teamAlert(`Allergy form: ${p.name}, ${p.seat.label}`, saved
    ? [`${p.name} (${p.seat.label}) sent the allergy form.`, 'The details are in the Allergies tab of the Sheet.']
    : [`${p.name} (${p.seat.label}) sent the allergy form.`, `Picked: ${picks.join(', ') || 'none'}`, `Note: ${note || '-'}`], p.email);
  return json({ ok: true, name: p.name });
};
