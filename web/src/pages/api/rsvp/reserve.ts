// POST { name, email, code, token, consent } → checks the emailed code, then records the reservation:
//  1. emails the team (RSVP_NOTIFY_TO, default onevacantseat@gmail.com) — this is the record, works with a "Sending access" key
//  2. emails the person a confirmation
//  3. also adds them as a Resend contact (in RESEND_SEGMENT_ID if set) — only works with a "Full access" key; skipped quietly otherwise
import type { APIRoute } from 'astro';
import { EMAIL_RE, checkCode, env, json, normEmail, resend } from '../../../lib/rsvp-otp';
export const prerender = false;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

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

  const from = env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>';
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' });

  // 1. the record: one email per reservation to the team inbox
  const team = await resend('/emails', key, {
    from, to: [env('RSVP_NOTIFY_TO') || 'onevacantseat@gmail.com'], reply_to: email,
    subject: `New RSVP: ${name}`,
    text: `Nickname: ${name}\nEmail: ${email}\nConsent: yes\nTime (Lagos): ${when}`,
  });
  if (!team.ok) {
    console.error('[rsvp/reserve] team email', team.status, await team.text().catch(() => ''));
    return json({ error: "We couldn't save your seat. Try again." }, 502);
  }

  // 2. confirmation to the person (a failure here doesn't undo the reservation)
  const conf = await resend('/emails', key, {
    from, to: [email],
    subject: 'Your seat is reserved',
    text: `Hi ${name},\n\nYour seat at Vacant Seat EXB is reserved. We'll email you the details before the event.\n\nVacant Seat\nhttps://onevacantseat.com`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#0d0d0d;line-height:1.5"><p>Hi ${esc(name)},</p><p>Your seat at Vacant Seat EXB is reserved. We'll email you the details before the event.</p><p><a href="https://onevacantseat.com" style="color:#0d0d0d">onevacantseat.com</a></p></div>`,
  });
  if (!conf.ok) console.error('[rsvp/reserve] confirmation', conf.status, await conf.text().catch(() => ''));

  // 3. optional contact list
  const segment = env('RESEND_SEGMENT_ID');
  const c = await resend('/contacts', key, { email, first_name: name, unsubscribed: false, ...(segment ? { segments: [{ id: segment }] } : {}) });
  if (!c.ok && c.status !== 409) console.warn('[rsvp/reserve] contact not saved', c.status);

  return json({ ok: true, name });
};
