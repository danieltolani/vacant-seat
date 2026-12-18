// POST { email } → adds someone to the guest list (they come to watch, no seat, no raffle):
//  1. a Resend contact in the "Guests" segment (made the first time) — this is the list
//  2. emails the team (RSVP_NOTIFY_TO, default onevacantseat@gmail.com)
//  3. emails the guest a confirmation
// No code check: guests only give an email, and being on the guest list twice changes nothing.
import type { APIRoute } from 'astro';
import { EMAIL_RE, env, json, normEmail, resend, resendGet } from '../../../lib/rsvp-otp';
export const prerender = false;

const SEGMENT = 'Guests';

async function guestSegment(key: string): Promise<string> {
  const j = await resendGet('/segments', key);
  const hit = (j.data ?? []).find((s: any) => String(s.name).trim().toLowerCase() === SEGMENT.toLowerCase());
  if (hit) return hit.id;
  const r = await resend('/segments', key, { name: SEGMENT });
  if (!r.ok) throw new Error(`Resend create segment → ${r.status} ${await r.text().catch(() => '')}`);
  return (await r.json()).id as string;
}

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: "The guest list isn't switched on yet." }, 503);
  const b = await request.json().catch(() => ({}));
  const email = normEmail(b.email);
  if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);

  let segment: string;
  try { segment = await guestSegment(key); } catch (e) { console.error('[rsvp/guest] segment', (e as Error).message); return json({ error: "We couldn't add you. Try again." }, 502); }

  // already on the list? say so, without emailing again
  try {
    const list = await resendGet(`/contacts?segment_id=${segment}&limit=100`, key);
    if ((list.data ?? []).some((c: any) => String(c.email).toLowerCase() === email)) return json({ ok: true, already: true });
  } catch {}

  let c = await resend('/contacts', key, { email, unsubscribed: false, segments: [{ id: segment }] });
  if (c.status === 409 || c.status === 422) c = await resend(`/contacts/${encodeURIComponent(email)}/segments/${segment}`, key, {});
  if (!c.ok) {
    console.error('[rsvp/guest] contact', c.status, await c.text().catch(() => ''));
    return json({ error: "We couldn't add you. Try again." }, 502);
  }

  const from = env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>';
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' });
  const team = await resend('/emails', key, {
    from, to: [env('RSVP_NOTIFY_TO') || 'onevacantseat@gmail.com'], reply_to: email,
    subject: `New guest: ${email}`,
    text: `Guest (attending only, no seat)\nEmail: ${email}\nTime (Lagos): ${when}`,
  });
  if (!team.ok) console.error('[rsvp/guest] team email', team.status, await team.text().catch(() => ''));

  const conf = await resend('/emails', key, {
    from, to: [email],
    subject: "You're on the guest list",
    text: `You're on the guest list for One Vacant Seat EXB.\n\nSat 9 Jan 2027, 11:30am to 6pm, Bali Recreational Center, City Park, Abuja. Entry is free. We'll email you the details before the day.\n\nVacant Seat\nhttps://onevacantseat.com/exb`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#0d0d0d;line-height:1.5"><p>You're on the guest list for One Vacant Seat EXB.</p><p>Sat 9 Jan 2027, 11:30am to 6pm, Bali Recreational Center, City Park, Abuja. Entry is free. We'll email you the details before the day.</p><p><a href="https://onevacantseat.com/exb" style="color:#0d0d0d">onevacantseat.com/exb</a></p></div>`,
  });
  if (!conf.ok) console.error('[rsvp/guest] confirmation', conf.status, await conf.text().catch(() => ''));

  return json({ ok: true });
};
