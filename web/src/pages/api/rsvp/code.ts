// POST { email } → emails a 6-digit code with Resend and returns { token } for /api/rsvp/reserve.
import type { APIRoute } from 'astro';
import { CODE_TTL_MS, EMAIL_RE, env, json, mailboxKey, newCode, normEmail, resend, signCode } from '../../../lib/rsvp-otp';
import { otpEmail } from '../../../lib/email/messages';
import { SITE } from '../../../lib/event';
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
    if (had) return json({ error: `This email already has a seat (${had.label}).`, already: had.id }, 409);
  } catch (e) { console.error('[rsvp/code] seats', (e as Error).message); }

  const code = newCode();
  // the email's button goes back to the page they came from: /exb (and its #rsvp card) or /rsvp
  const from = request.headers.get('referer') || '';
  const page = /\/exb(\b|\/|\?|#|$)/.test(from) ? `${SITE()}/exb` : `${SITE()}/rsvp`;
  const token = await signCode(to, code, key);
  // #verify=… fills the code in for them (the fragment never reaches a server); the page still checks it on reserve
  const mail = otpEmail(code, Date.now() + CODE_TTL_MS, `${page}#verify=${code}.${token}`);
  const r = await resend('/emails', key, {
    from: env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>',
    to: [to],
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });
  if (!r.ok) {
    console.error('[rsvp/code] Resend', r.status, await r.text().catch(() => ''));
    return json({ error: "We couldn't send the code. Try again." }, 502);
  }
  return json({ token });
};
