// POST { name, email, code, token, consent } → checks the emailed code and saves the reservation
// as a Resend contact (in RESEND_SEGMENT_ID when that is set).
import type { APIRoute } from 'astro';
import { EMAIL_RE, checkCode, env, json, normEmail, resend } from '../../../lib/rsvp-otp';
export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: "Reservations aren't switched on yet." }, 503);
  const b = await request.json().catch(() => ({}));
  const email = normEmail(b.email);
  const name = String(b.name ?? '').trim().slice(0, 40);
  if (!name) return json({ error: 'Add a nickname.' }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
  if (b.consent !== 'yes') return json({ error: 'Pick "Yes, I do." to reserve.' }, 400);
  if (!(await checkCode(email, b.code, b.token, key))) return json({ error: 'That code is wrong or has expired.' }, 400);

  const segment = env('RESEND_SEGMENT_ID');
  const r = await resend('/contacts', key, {
    email, first_name: name, unsubscribed: false,
    ...(segment ? { segments: [{ id: segment }] } : {}),
  });
  if (!r.ok && r.status !== 409) {
    console.error('[rsvp/reserve] Resend', r.status, await r.text().catch(() => ''));
    return json({ error: "We couldn't save your seat. Try again." }, 502);
  }
  return json({ ok: true, name });
};
