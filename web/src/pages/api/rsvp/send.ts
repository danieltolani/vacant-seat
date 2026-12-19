// Scheduled emails: "Tomorrow" (evening of Fri 8 Jan) and "Today" (7am Sat 9 Jan), each in a participant and a guest version.
// Vercel Cron calls GET /api/rsvp/send?which=tomorrow|today (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
// You can also run it by hand: same URL with header x-admin-key: <ADMIN_PASSWORD>.
//   &dry=1    count who would get it, send nothing
//   &force=1  send even if today isn't the planned day (for a test, use &only=you@example.com)
//   &only=a@b.com  send only to this address (it must be on a seat or the guest list)
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { capacity, seatState } from '../../../lib/rsvp-seats';
import { guestList, guestTicket, participantTicket, personToken } from '../../../lib/people';
import { FROM, teamAlert } from '../../../lib/alerts';
import { todayGuestEmail, todayParticipantEmail, tomorrowGuestEmail, tomorrowParticipantEmail, type Mail } from '../../../lib/email/messages';
export const prerender = false;

const PLAN: Record<string, string> = { tomorrow: '2027-01-08', today: '2027-01-09' }; // Lagos dates

function allowed(request: Request) {
  const cron = env('CRON_SECRET'), admin = env('ADMIN_PASSWORD');
  const auth = request.headers.get('authorization') ?? '';
  return (!!cron && auth === `Bearer ${cron}`) || (!!admin && request.headers.get('x-admin-key') === admin);
}

async function batch(key: string, mails: { to: string; mail: Mail }[], idem: string) {
  let sent = 0;
  for (let i = 0; i < mails.length; i += 100) {
    const chunk = mails.slice(i, i + 100);
    const r = await fetch(`${env('RESEND_API_BASE') || 'https://api.resend.com'}/emails/batch`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `${idem}-${i / 100}` },
      body: JSON.stringify(chunk.map(({ to, mail }) => ({ from: FROM(), to: [to], subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers }))),
    });
    if (!r.ok) { console.error('[rsvp/send] batch', r.status, await r.text().catch(() => '')); continue; }
    sent += chunk.length;
    await new Promise((res) => setTimeout(res, 600));   // stay under Resend's ~2 requests a second
  }
  return sent;
}

export const GET: APIRoute = async ({ request, url }) => {
  if (!allowed(request)) return json({ error: 'Not allowed.' }, 401);
  const key = env('RESEND_API_KEY');
  if (!key) return json({ error: 'not set up' }, 503);
  const which = url.searchParams.get('which') ?? '';
  if (!PLAN[which]) return json({ error: 'Use ?which=tomorrow or ?which=today.' }, 400);
  const lagosToday = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
  const dry = url.searchParams.get('dry') === '1', force = url.searchParams.get('force') === '1';
  const only = (url.searchParams.get('only') ?? '').trim().toLowerCase();
  if (lagosToday !== PLAN[which] && !force && !dry) return json({ skipped: `Planned for ${PLAN[which]} (Lagos), today is ${lagosToday}.` });

  const cap = capacity();
  const participants: { to: string; mail: Mail }[] = [];
  for (const seat of await seatState(key)) {
    for (const [i, p] of seat.people.slice(0, cap).entries()) {
      const info = { name: p.name, seatLabel: seat.label, number: i + 1, capacity: cap, ticket: participantTicket(seat, i + 1, p.name), token: await personToken(p.email) };
      participants.push({ to: p.email, mail: which === 'tomorrow' ? tomorrowParticipantEmail(info) : todayParticipantEmail(info) });
    }
  }
  const taken = new Set(participants.map((x) => x.to.toLowerCase()));
  const guests: { to: string; mail: Mail }[] = [];
  for (const [i, g] of (await guestList(key)).guests.entries()) {
    if (taken.has(g.email.toLowerCase())) continue;   // on a seat too: they get the participant version only
    const info = { ticket: guestTicket(i + 1), token: await personToken(g.email) };
    guests.push({ to: g.email, mail: which === 'tomorrow' ? tomorrowGuestEmail(info) : todayGuestEmail(info) });
  }
  const pick = (l: typeof participants) => (only ? l.filter((x) => x.to.toLowerCase() === only) : l);
  const P = pick(participants), G = pick(guests);
  if (dry) return json({ which, participants: P.length, guests: G.length, dry: true });

  const tag = `${which}-${only || 'all'}-${force ? Date.now() : PLAN[which]}`;
  const sentP = await batch(key, P, `p-${tag}`), sentG = await batch(key, G, `g-${tag}`);
  await teamAlert(`Sent "${which}" emails: ${sentP} participants, ${sentG} guests`, [`Participants: ${sentP} of ${P.length}`, `Guests: ${sentG} of ${G.length}`]);
  return json({ which, participants: sentP, guests: sentG });
};
