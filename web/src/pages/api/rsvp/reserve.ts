// POST { name, email, code, token, consent } → checks the emailed code, then records the reservation:
//  1. adds them as a Resend contact in the seat's segment ("Seat A" …) — this is the list; needs a "Full access" key
//  2. emails the team (RSVP_NOTIFY_TO, default onevacantseat@gmail.com)
//  3. emails the person a confirmation
import type { APIRoute } from 'astro';
import { EMAIL_RE, checkCode, env, json, mailboxKey, normEmail, resend } from '../../../lib/rsvp-otp';
import { capacity, seatState } from '../../../lib/rsvp-seats';
export const prerender = false;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: "Reservations aren't switched on yet." }, 503);
  const b = await request.json().catch(() => ({}));
  const email = normEmail(b.email);
  const name = String(b.name ?? '').trim().slice(0, 8).trim();   // /exb allows 8 (A1 - NICKNAME); /rsvp's field still stops at 6
  if (!name) return json({ error: 'Add a nickname.' }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
  if (b.consent !== 'yes') return json({ error: 'Pick "Yes, I do." to reserve.' }, 400);
  if (!(await checkCode(email, b.code, b.token, key))) return json({ error: 'That code is wrong or has expired.' }, 400);

  // the seat: the one they picked, or the first open seat with room
  let seats;
  try { seats = await seatState(key); } catch (e) { console.error('[rsvp/reserve] seats', (e as Error).message); return json({ error: "We couldn't save your seat. Try again." }, 502); }
  const cap = capacity();
  const seat = b.seat ? seats.find((s) => s.id === b.seat) : seats.find((s) => s.open && s.people.length < cap);
  if (!seat || !seat.open || !seat.segment) return json({ error: "That seat isn't open yet." }, 400);
  // one mailbox, one seat, across every seat (gmail dots / +tags count as the same person)
  const mine = mailboxKey(email), had = seats.find((s) => s.people.some((p) => mailboxKey(p.email) === mine));
  if (had) return json({ error: `This email already has a seat (${had.label}).`, already: had.id }, 409);
  if (seat.people.length >= cap) return json({ error: `${seat.label} is full.` }, 409);

  // 1. the list: contact in the seat's segment (if they already exist as a contact, just add them to the segment)
  let c = await resend('/contacts', key, { email, first_name: name, unsubscribed: false, segments: [{ id: seat.segment }] });
  if (c.status === 409 || c.status === 422) c = await resend(`/contacts/${encodeURIComponent(email)}/segments/${seat.segment}`, key, {});
  if (!c.ok) {
    console.error('[rsvp/reserve] contact', c.status, await c.text().catch(() => ''));
    return json({ error: "We couldn't save your seat. Try again." }, 502);
  }

  const from = env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>';
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' });

  // 2. one email per reservation to the team inbox
  const team = await resend('/emails', key, {
    from, to: [env('RSVP_NOTIFY_TO') || 'onevacantseat@gmail.com'], reply_to: email,
    subject: `New RSVP: ${name} (${seat.label})`,
    text: `Nickname: ${name}\nEmail: ${email}\nSeat: ${seat.label} (${seat.people.length + 1}/${cap})\nConsent: yes\nTime (Lagos): ${when}`,
  });
  if (!team.ok) console.error('[rsvp/reserve] team email', team.status, await team.text().catch(() => ''));

  // 3. confirmation to the person (a failure here doesn't undo the reservation)
  const conf = await resend('/emails', key, {
    from, to: [email],
    subject: 'Your seat is reserved',
    text: `Hi ${name},\n\nYour place on ${seat.label} at Vacant Seat EXB is reserved. We'll email you the details before the event.\n\nVacant Seat\nhttps://onevacantseat.com`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#0d0d0d;line-height:1.5"><p>Hi ${esc(name)},</p><p>Your place on ${seat.label} at Vacant Seat EXB is reserved. We'll email you the details before the event.</p><p><a href="https://onevacantseat.com" style="color:#0d0d0d">onevacantseat.com</a></p></div>`,
  });
  if (!conf.ok) console.error('[rsvp/reserve] confirmation', conf.status, await conf.text().catch(() => ''));

  return json({ ok: true, name, seat: seat.id });
};
