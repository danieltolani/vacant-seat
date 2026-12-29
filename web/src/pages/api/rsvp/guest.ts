// POST { email, watch } → adds someone to the guest list (they come to watch, no seat, no raffle).
// watch: 'stream' if they'll watch online, anything else means they're coming in person:
//  1. a Resend contact in the "Guests" segment (made the first time) — this is the list
//  2. tells the team (instant email to TEAM_ALERT_EMAIL) and adds a row to the Google Sheet
//  3. emails the guest the "You're on the guest list" email (ticket + map), or the livestream one (link to /live)
// No code check: guests only give an email, and being on the guest list twice changes nothing.
import type { APIRoute } from 'astro';
import { EMAIL_RE, env, json, normEmail, resend } from '../../../lib/rsvp-otp';
import { guestList, guestSegment, guestTicket, personToken } from '../../../lib/people';
import { FROM, teamAlert } from '../../../lib/alerts';
import { lagosNow, logRow } from '../../../lib/sheets';
import { guestListEmail, streamListEmail } from '../../../lib/email/messages';
import { firstToday, setWatching } from '../../../lib/live';
import { linkSignup, readCookie } from '../../../lib/visits';
export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: "The guest list isn't switched on yet." }, 503);
  const b = await request.json().catch(() => ({}));
  const email = normEmail(b.email);
  if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);

  const online = b.watch === 'stream';

  let segment: string;
  try { segment = await guestSegment(key); } catch (e) { console.error('[rsvp/guest] segment', (e as Error).message); return json({ error: "We couldn't add you. Try again." }, 502); }

  // already on the list? say so, without emailing again
  let place = 0;
  try { place = (await guestList(key)).guests.findIndex((c) => c.email.toLowerCase() === email) + 1; } catch {}
  if (place) {
    try {
      // they may be switching between coming and watching online: keep the latest choice, and send the matching email once
      const changed = await setWatching(email, online);
      if (changed) {
        await Promise.all([
          teamAlert(`Guest changed plans: ${email}`, [online ? 'Now watching the livestream' : 'Now coming in person', `Email: ${email}`, `Time (Lagos): ${lagosNow()}`], email),
          logRow('Guests', [lagosNow(), email, 'Changed', online ? 'Livestream' : 'In person']),
        ]);
        if (await firstToday(email)) await confirm(key, email, online, place);
      }
      return json({ ok: true, already: true, changed });
    } catch (e) {
      console.error('[rsvp/guest] switching', (e as Error).message);
      return online ? json({ error: "We couldn't save that. Try again." }, 502) : json({ ok: true, already: true });
    }
  }

  // before they join the list, so someone watching online is never counted as coming
  try { await setWatching(email, online); }
  catch (e) { console.error('[rsvp/guest] watching', (e as Error).message); if (online) return json({ error: "We couldn't add you. Try again." }, 502); }

  let c = await resend('/contacts', key, { email, unsubscribed: false, segments: [{ id: segment }] });
  if (c.status === 409 || c.status === 422) c = await resend(`/contacts/${encodeURIComponent(email)}/segments/${segment}`, key, {});
  if (!c.ok) {
    console.error('[rsvp/guest] contact', c.status, await c.text().catch(() => ''));
    return json({ error: "We couldn't add you. Try again." }, 502);
  }

  // their guest number = place on the list (oldest first)
  let number = 0;
  try { const { guests } = await guestList(key); number = guests.findIndex((x) => x.email.toLowerCase() === email) + 1; } catch {}
  if (number < 1) number = 1;
  const ticket = guestTicket(number);

  await Promise.all([
    teamAlert(`New guest: ${email}`, [online ? 'Watching the livestream' : 'Guest (attending only, no seat)', `Email: ${email}`, `Ticket: ${ticket}`, `Time (Lagos): ${lagosNow()}`], email),
    logRow('Guests', [lagosNow(), email, ticket, online ? 'Livestream' : 'In person']),
    linkSignup(readCookie(request.headers.get('cookie')), email, 'Guest list'),   // ties their earlier visits to this email (Analytics)
  ]);

  await confirm(key, email, online, number);
  return json({ ok: true });
};

async function confirm(key: string, email: string, online: boolean, number: number) {
  const g = { ticket: guestTicket(number), token: await personToken(email) };
  const mail = online ? streamListEmail(g) : guestListEmail(g);
  const conf = await resend('/emails', key, { from: FROM(), to: [email], subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers });
  if (!conf.ok) console.error('[rsvp/guest] confirmation', conf.status, await conf.text().catch(() => ''));
}
