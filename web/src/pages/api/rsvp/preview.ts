// GET /api/rsvp/preview?key=<ADMIN_PASSWORD>&mail=01|02|03|03s|04a|04b|04c|05a|05b|05c → that email with sample data, in the browser.
import type { APIRoute } from 'astro';
import { env } from '../../../lib/rsvp-otp';
import * as M from '../../../lib/email/messages';
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const pass = env('ADMIN_PASSWORD');
  if (!pass || url.searchParams.get('key') !== pass) return new Response('Not allowed.', { status: 401 });
  const p = { name: 'TUNDE', seatLabel: 'Seat A', number: 7, capacity: 10, ticket: 'A07-TUNDE', token: 'preview' };
  const g = { ticket: 'G0142', token: 'preview' };
  const all: Record<string, () => M.Mail> = {
    '01': () => M.otpEmail('482913', Date.now() + 15 * 60_000),
    '02': () => M.youreInEmail(p), '03': () => M.guestListEmail(g),
    '04a': () => M.tomorrowParticipantEmail(p), '04b': () => M.tomorrowGuestEmail(g),
    '03s': () => M.streamListEmail(g), '04c': () => M.tomorrowStreamEmail(g), '05c': () => M.todayStreamEmail(g),
    '05a': () => M.todayParticipantEmail(p), '05b': () => M.todayGuestEmail(g),
  };
  const pick = all[url.searchParams.get('mail') ?? ''];
  if (!pick) return new Response(Object.keys(all).map((k) => `<a href="?key=${encodeURIComponent(pass)}&mail=${k}">${k}</a>`).join(' · '), { headers: { 'content-type': 'text/html' } });
  const m = pick();
  return new Response(m.html.replace('<body', `<body data-subject="${m.subject.replace(/"/g, '')}"`), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
};
