// The links on onevacantseat.com/live, for /admin → Livestream.
// GET → { on, links }. POST { links: [{ name, url }] } → saves them (an empty list takes them all off).
// Needs the header x-admin-key to match the ADMIN_PASSWORD env var.
import type { APIRoute } from 'astro';
import { env, json } from '../../../lib/rsvp-otp';
import { clean, getLinks, liveOn, saveLinks } from '../../../lib/live';
export const prerender = false;

const refuse = (request: Request) => {
  const pass = env('ADMIN_PASSWORD');
  if (!pass) return json({ error: 'Set ADMIN_PASSWORD in Vercel first.' }, 503);
  return request.headers.get('x-admin-key') === pass ? null : json({ error: 'Wrong password.' }, 401);
};

export const GET: APIRoute = async ({ request }) => {
  const no = refuse(request); if (no) return no;
  try { return json({ on: liveOn(), links: await getLinks() }); }
  catch (e) { console.error('[rsvp/live]', (e as Error).message); return json({ error: "Couldn't load the links. Try again." }, 502); }
};

export const POST: APIRoute = async ({ request }) => {
  const no = refuse(request); if (no) return no;
  if (!liveOn()) return json({ error: 'Connect Upstash for Redis in Vercel → Storage first.' }, 503);
  const b = await request.json().catch(() => ({}));
  if (!Array.isArray(b.links)) return json({ error: 'No links sent.' }, 400);
  const { links, bad } = clean(b.links);
  if (bad.length) return json({ error: `Check the name and link for: ${bad.join(', ')}. Links need to start with https://` }, 400);
  try { await saveLinks(links); return json({ ok: true, on: true, links }); }
  catch (e) { console.error('[rsvp/live]', (e as Error).message); return json({ error: "Couldn't save the links. Try again." }, 502); }
};
