// Visitor analytics for /admin → Analytics. First-party only: no Google/Meta trackers and no IP addresses stored.
// Each browser gets a random visitor ID in a cookie (vs_vid); every page view is posted to /api/rsvp/visit and kept
// in Upstash Redis (REST API, no npm package). A "visit" is a run of page views with less than 30 minutes between them.
// City/country come from Vercel's request headers at the moment of the visit; only the city name is kept.
// Everything expires 150 days after it was last touched (about 90 days after the 9 Jan event).
//
// Env vars (Vercel → Project → Settings → Environment Variables), added automatically when Daniel connects
// Upstash for Redis from Vercel → Storage (Marketplace, free plan is enough):
//   KV_REST_API_URL + KV_REST_API_TOKEN   (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
// Without them the tracker does nothing and the admin says analytics isn't switched on.
import { env } from './rsvp-otp';

export const VISIT_GAP_MS = 30 * 60 * 1000;
export const LIVE_MS = 5 * 60 * 1000;
const TTL = 150 * 24 * 3600;
export const COOKIE = 'vs_vid';

const url = () => env('KV_REST_API_URL') || env('UPSTASH_REDIS_REST_URL');
const token = () => env('KV_REST_API_TOKEN') || env('UPSTASH_REDIS_REST_TOKEN');
export const analyticsOn = () => !!(url() && token());

/** Runs several Redis commands in one round trip; returns each command's result (or null on error). */
export async function redis(cmds: (string | number)[][]): Promise<any[]> {
  if (!cmds.length) return [];
  const r = await fetch(`${url()}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
  });
  if (!r.ok) throw new Error(`Redis ${r.status} ${await r.text().catch(() => '')}`);
  const out = (await r.json()) as { result?: unknown; error?: string }[];
  return out.map((x) => (x.error ? null : x.result));
}

/** HGETALL comes back as [k, v, k, v…] over REST */
export const obj = (a: unknown): Record<string, string> => {
  const o: Record<string, string> = {};
  if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1];
  return o;
};

/** Lagos calendar day (WAT = UTC+1, no daylight saving) */
export const lagosDay = (ms: number) => new Date(ms + 3600_000).toISOString().slice(0, 10);
export const daysBack = (n: number, now = Date.now()) => Array.from({ length: n }, (_, i) => lagosDay(now - (n - 1 - i) * 86400_000));

export const newVisitorId = () => 'v_' + crypto.randomUUID().replace(/-/g, '').slice(0, 10);
export const validId = (s: unknown): s is string => typeof s === 'string' && /^v_[a-f0-9]{10}$/.test(s);
export const readCookie = (header: string | null, name = COOKIE) =>
  (header ?? '').split(/;\s*/).map((p) => p.split('=')).find(([k]) => k === name)?.[1];

export const isBot = (ua: string) => !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|headless|lighthouse|vercel/i.test(ua);

export function device(ua: string): { kind: 'Phone' | 'Tablet' | 'Computer'; label: string } {
  const os = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const br = /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const kind = os === 'iPad' || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /iPhone|Android|Mobile/.test(ua) ? 'Phone' : 'Computer';
  return { kind, label: `${os} · ${br}` };
}

/** Where a visit came from, in plain words */
export function source(ref: string, search: string, host: string): string | null {
  const q = new URLSearchParams(search);
  const tag = (q.get('utm_source') || q.get('ref') || '').toLowerCase();
  let h = '';
  try { h = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch {}
  if (h && host && h === host.replace(/^www\./, '')) return null;        // moving between our own pages
  const s = tag || h;
  if (!s) return 'Typed the address';
  if (/instagram|^ig$/.test(s)) return 'Instagram';
  if (/whatsapp|wa\.me/.test(s)) return 'WhatsApp';
  if (/^t\.co$|twitter|^x$|x\.com/.test(s)) return 'X (Twitter)';
  if (/facebook|fb\.|^fb$/.test(s)) return 'Facebook';
  if (/tiktok/.test(s)) return 'TikTok';
  if (/linkedin|lnkd/.test(s)) return 'LinkedIn';
  if (/google/.test(s)) return 'Google';
  if (/mail|resend/.test(s)) return 'Email';
  return 'Other';
}

export type VisitEntry = { at: number; src: string; pages: string[]; signup?: string };

/** One page view. Returns nothing; analytics must never break a page. */
export async function recordView(o: { vid: string; path: string; src: string | null; ua: string; city: string; country: string; now?: number }) {
  const now = o.now ?? Date.now(), day = lagosDay(now), k = `v:${o.vid}`, lk = `vlog:${o.vid}`;
  const [vRaw, firstLog] = await redis([['HGETALL', k], ['LINDEX', lk, 0]]);
  const v = obj(vRaw);
  const last = Number(v.last) || 0, before = Number(v.visits) || 0;
  const isNew = !last || now - last > VISIT_GAP_MS;
  const dev = device(o.ua), src = o.src ?? 'Typed the address';
  const cmds: (string | number)[][] = [
    ['HSET', k, 'last', now, 'device', dev.label, 'kind', dev.kind, ...(o.city ? ['city', o.city, 'country', o.country] : [])],
    ['HINCRBY', k, 'views', 1],
    ['ZADD', 'visitors', now, o.vid],
    ['HINCRBY', `d:${day}`, 'views', 1],
    ['HINCRBY', `pg:${day}`, o.path, 1],
    ['EXPIRE', `pg:${day}`, TTL],
  ];
  if (!v.first) cmds.push(['HSET', k, 'first', now, 'src', src]);
  if (isNew) {
    cmds.push(['HINCRBY', k, 'visits', 1], ['LPUSH', lk, JSON.stringify({ at: now, src, pages: [o.path] } satisfies VisitEntry)], ['LTRIM', lk, 0, 59],
      ['HINCRBY', `d:${day}`, 'visits', 1], ['PFADD', `du:${day}`, o.vid], ['HINCRBY', `src:${day}`, src, 1], ['HINCRBY', `dev:${day}`, dev.kind, 1],
      ['EXPIRE', `du:${day}`, TTL], ['EXPIRE', `src:${day}`, TTL], ['EXPIRE', `dev:${day}`, TTL]);
    if (before >= 1) cmds.push(['HINCRBY', `d:${day}`, 'returning', 1], ['PFADD', `dr:${day}`, o.vid], ['EXPIRE', `dr:${day}`, TTL]);
  } else if (firstLog) {
    try {
      const e = JSON.parse(String(firstLog)) as VisitEntry;
      if (e.pages[e.pages.length - 1] !== o.path && e.pages.length < 25) { e.pages.push(o.path); cmds.push(['LSET', lk, 0, JSON.stringify(e)]); }
    } catch {}
  }
  cmds.push(['EXPIRE', k, TTL], ['EXPIRE', lk, TTL], ['EXPIRE', `d:${day}`, TTL]);
  await redis(cmds);
}

/** Called when someone signs up: ties this browser's visits to their email. */
export async function linkSignup(vid: string | undefined, email: string, what: string, now = Date.now()) {
  if (!analyticsOn() || !validId(vid)) return;
  try {
    const k = `v:${vid}`, lk = `vlog:${vid}`, day = lagosDay(now);
    const [vRaw, firstLog] = await redis([['HGETALL', k], ['LINDEX', lk, 0]]);
    const v = obj(vRaw);
    const cmds: (string | number)[][] = [
      ['HSET', k, 'email', email, 'signedAt', now, 'signedVisit', Number(v.visits) || 1, 'signedAs', what],
      ['SET', `e:${email}`, vid, 'EX', TTL], ['HINCRBY', `d:${day}`, 'signups', 1], ['EXPIRE', `d:${day}`, TTL], ['EXPIRE', k, TTL],
    ];
    if (firstLog) { try { const e = JSON.parse(String(firstLog)) as VisitEntry; e.signup = what; cmds.push(['LSET', lk, 0, JSON.stringify(e)]); } catch {} }
    await redis(cmds);
  } catch (e) { console.error('[visits] link', (e as Error).message); }
}

export type Visitor = { id: string; email?: string; first: number; last: number; visits: number; views: number; city?: string; country?: string; device?: string; kind?: string; src?: string; signedAt?: number; signedVisit?: number; signedAs?: string };
export const toVisitor = (id: string, v: Record<string, string>): Visitor => ({
  id, email: v.email, first: Number(v.first) || Number(v.last) || 0, last: Number(v.last) || 0, visits: Number(v.visits) || 0, views: Number(v.views) || 0,
  city: v.city, country: v.country, device: v.device, kind: v.kind, src: v.src,
  signedAt: v.signedAt ? Number(v.signedAt) : undefined, signedVisit: v.signedVisit ? Number(v.signedVisit) : undefined, signedAs: v.signedAs,
});
