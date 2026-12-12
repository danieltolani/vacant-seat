// POST { email } → emails a 6-digit code with Resend and returns { token } for /api/rsvp/reserve.
import type { APIRoute } from 'astro';
import { EMAIL_RE, env, json, mailboxKey, newCode, normEmail, resend, signCode } from '../../../lib/rsvp-otp';
import { seatState } from '../../../lib/rsvp-seats';
export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: "Email codes aren't switched on yet." }, 503);
  const { email } = await request.json().catch(() => ({}));
  const to = normEmail(email);
  if (to.length > 254 || !EMAIL_RE.test(to)) return json({ error: 'Enter a valid email address.' }, 400);

  // one email, one seat: no code for a mailbox that already has a seat (checked again on reserve)
  try {
    const k = mailboxKey(to), seats = await seatState(key);
    const had = seats.find((s) => s.people.some((p) => mailboxKey(p.email) === k));
    if (had) return json({ error: `This email already has a seat (${had.label}). One seat per person.`, already: had.id }, 409);
  } catch (e) { console.error('[rsvp/code] seats', (e as Error).message); }

  const code = newCode();
  const r = await resend('/emails', key, {
    from: env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>',
    to: [to],
    subject: `${code} is your Vacant Seat code`,
    text: `Your code is ${code}\n\nType it into the RSVP form to reserve your seat. It works for 15 minutes.\n\nIf you didn't ask for this, you can ignore this email.\n\nVacant Seat\nhttps://onevacantseat.com`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#0d0d0d;line-height:1.5">
  <p>Your code is</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0 16px">${code}</p>
  <p>Type it into the RSVP form to reserve your seat. It works for 15 minutes.</p>
  <p style="color:#646464">If you didn't ask for this, you can ignore this email.</p>
  <p><a href="https://onevacantseat.com" style="color:#0d0d0d">onevacantseat.com</a></p>
</div>`,
  });
  if (!r.ok) {
    console.error('[rsvp/code] Resend', r.status, await r.text().catch(() => ''));
    return json({ error: "We couldn't send the code. Try again." }, 502);
  }
  return json({ token: await signCode(to, code, key) });
};
