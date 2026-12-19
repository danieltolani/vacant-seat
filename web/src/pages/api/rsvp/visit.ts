// POST { path, ref, search } → records one page view for /admin → Analytics (see lib/visits.ts).
// Only called after the visitor accepts the cookie card (VisitTracker). Gives the browser a random visitor ID cookie
// the first time; { optout: true } clears it. No IP address is stored.
// Always answers 204 quickly, even when analytics is off or something fails, so pages never wait on it.
import type { APIRoute } from 'astro';
import { COOKIE, analyticsOn, isBot, newVisitorId, readCookie, recordView, source, validId } from '../../../lib/visits';
export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const headers = new Headers({ 'cache-control': 'no-store' });
  const ua = request.headers.get('user-agent') ?? '';
  if (!analyticsOn() || isBot(ua)) return new Response(null, { status: 204, headers });
  const b = await request.json().catch(() => ({}));
  if (b.optout) {                                    // said "No thanks": forget this browser's visitor cookie
    headers.append('set-cookie', `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly; Secure`);
    return new Response(null, { status: 204, headers });
  }
  const path = String(b.path ?? '/').split('?')[0].slice(0, 80) || '/';
  if (path.startsWith('/admin')) return new Response(null, { status: 204, headers });

  let vid = readCookie(request.headers.get('cookie'));
  if (!validId(vid)) {
    vid = newVisitorId();
    headers.append('set-cookie', `${COOKIE}=${vid}; Path=/; Max-Age=${180 * 86400}; SameSite=Lax; HttpOnly; Secure`);
  }
  const dec = (s: string | null) => { try { return decodeURIComponent(s ?? ''); } catch { return s ?? ''; } };
  try {
    await recordView({
      vid, path, ua,
      src: source(String(b.ref ?? ''), String(b.search ?? ''), new URL(request.url).hostname),
      city: dec(request.headers.get('x-vercel-ip-city')).slice(0, 60),
      country: (request.headers.get('x-vercel-ip-country') ?? '').slice(0, 2),
    });
  } catch (e) { console.error('[rsvp/visit]', (e as Error).message); }
  return new Response(null, { status: 204, headers });
};
