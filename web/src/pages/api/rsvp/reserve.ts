// POST { name, email, code, token, consent } → checks the emailed code, then records the reservation:
//  1. adds them as a Resend contact in the seat's segment ("Seat A" …) — this is the list; needs a "Full access" key
//  2. tells the team (instant email to TEAM_ALERT_EMAIL) and adds a row to the Google Sheet
//  3. emails the person the "You're in" email (ticket, live seat row, WhatsApp, cancel link)
import type { APIRoute } from 'astro';
import { EMAIL_RE, checkCode, env, json, mailboxKey, normEmail, resend } from '../../../lib/rsvp-otp';
import { capacity, seatState } from '../../../lib/rsvp-seats';
import { dropSeatCache, participantTicket, personToken } from '../../../lib/people';
import { FROM, teamAlert } from '../../../lib/alerts';
import { lagosNow, logRow } from '../../../lib/sheets';
import { youreInEmail } from '../../../lib/email/messages';
import { linkSignup, readCookie } from '../../../lib/visits';
export const prerender = false;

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

  dropSeatCache();
  const number = seat.people.length + 1;
  const ticket = participantTicket(seat, number, name);
  const token = await personToken(email);

  // 2. the team: instant alert + a row in the Google Sheet (neither can undo the reservation)
  await Promise.all([
    teamAlert(`New RSVP: ${name}, ${seat.label} (${number}/${cap})`, [`Nickname: ${name}`, `Email: ${email}`, `Seat: ${seat.label} (${number}/${cap})`, `Ticket: ${ticket}`, 'Consent: yes', `Time (Lagos): ${lagosNow()}`], email),
    logRow('RSVPs', [lagosNow(), name, email, seat.label, number, ticket, 'yes']),
    linkSignup(readCookie(request.headers.get('cookie')), email, seat.label),   // ties their earlier visits to this email (Analytics)
  ]);

  // 3. confirmation to the person: the "You're in" email
  const mail = youreInEmail({ name, seatLabel: seat.label, number, capacity: cap, ticket, token });
  const conf = await resend('/emails', key, { from: FROM(), to: [email], subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers });
  if (!conf.ok) console.error('[rsvp/reserve] confirmation', conf.status, await conf.text().catch(() => ''));

  // the participants' WhatsApp group, only to someone who has just got a seat (so the invite link isn't in public page code)
  return json({ ok: true, name, seat: seat.id, whatsapp: env('WHATSAPP_GROUP_URL') || undefined });
};
