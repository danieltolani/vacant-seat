// Admin → Analytics. GET ?range=today|7d|30d|all → overview numbers, the visitors in that range and everyone who
// signed up (with how many visits it took them and whether they came back). GET ?vid=v_… → one visitor and every visit.
// Needs the header x-admin-key to match ADMIN_PASSWORD, like /api/rsvp/admin. Data: lib/visits.ts (no IP addresses).
import type { APIRoute } from 'astro';
import { env, json, normEmail } from '../../../lib/rsvp-otp';
import { seatState } from '../../../lib/rsvp-seats';
import { guestList } from '../../../lib/people';
import { LIVE_MS, analyticsOn, daysBack, obj, redis, toVisitor, validId, type VisitEntry, type Visitor } from '../../../lib/visits';
export const prerender = false;

const RANGES: Record<string, number> = { today: 1, '7d': 7, '30d': 30, all: 120 };
const sum = (rows: Record<string, string>[], k: string) => rows.reduce((n, r) => n + (Number(r[k]) || 0), 0);
const merge = (rows: Record<string, string>[]) => {
  const out: Record<string, number> = {};
  for (const r of rows) for (const [k, v] of Object.entries(r)) out[k] = (out[k] ?? 0) + (Number(v) || 0);
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
};

export const GET: APIRoute = async ({ request, url }) => {
  const pass = env('ADMIN_PASSWORD');
  if (!pass) return json({ error: 'Set ADMIN_PASSWORD in Vercel first.' }, 503);
  if (request.headers.get('x-admin-key') !== pass) return json({ error: 'Wrong password.' }, 401);
  if (!analyticsOn()) return json({ on: false });

  try {
    // one visitor, every visit
    const vid = url.searchParams.get('vid');
    if (vid) {
      if (!validId(vid)) return json({ error: 'Unknown visitor.' }, 400);
      const [v, log] = await redis([['HGETALL', `v:${vid}`], ['LRANGE', `vlog:${vid}`, 0, 59]]);
      const visits = (Array.isArray(log) ? log : []).flatMap((s: string) => { try { return [JSON.parse(s) as VisitEntry]; } catch { return []; } });
      return json({ on: true, visitor: toVisitor(vid, obj(v)), visits });
    }

    const range = RANGES[url.searchParams.get('range') ?? '7d'] ? url.searchParams.get('range') ?? '7d' : '7d';
    const n = RANGES[range], now = Date.now();
    const days = daysBack(n, now), prev = daysBack(2 * n, now).slice(0, n), chartDays = daysBack(14, now);
    const since = new Date(`${days[0]}T00:00:00+01:00`).getTime();

    const cmds: (string | number)[][] = [];
    for (const d of [...new Set([...days, ...prev, ...chartDays])]) cmds.push(['HGETALL', `d:${d}`]);
    const dayKeys = [...new Set([...days, ...prev, ...chartDays])];
    for (const d of days) cmds.push(['HGETALL', `src:${d}`], ['HGETALL', `dev:${d}`], ['HGETALL', `pg:${d}`]);
    cmds.push(['PFCOUNT', ...days.map((d) => `du:${d}`)], ['PFCOUNT', ...prev.map((d) => `du:${d}`)], ['PFCOUNT', ...days.map((d) => `dr:${d}`)]);
    cmds.push(['ZCOUNT', 'visitors', now - LIVE_MS, '+inf'], ['ZCOUNT', 'visitors', since, '+inf'], ['ZREVRANGEBYSCORE', 'visitors', '+inf', since, 'LIMIT', 0, 500]);
    const res = await redis(cmds);
    const byDay: Record<string, Record<string, string>> = {};
    dayKeys.forEach((d, i) => (byDay[d] = obj(res[i])));
    let i = dayKeys.length;
    const src: Record<string, string>[] = [], dev: Record<string, string>[] = [], pg: Record<string, string>[] = [];
    for (const _ of days) { src.push(obj(res[i++])); dev.push(obj(res[i++])); pg.push(obj(res[i++])); }
    const [unique, prevUnique, returning, onNow, inRange, ids] = res.slice(i) as [number, number, number, number, number, string[]];

    const cur = days.map((d) => byDay[d]), before = prev.map((d) => byDay[d]);
    const ids2: string[] = Array.isArray(ids) ? ids : [];
    const vRows = ids2.length ? await redis(ids2.map((id) => ['HGETALL', `v:${id}`])) : [];
    const visitors: Visitor[] = ids2.map((id, k) => toVisitor(id, obj(vRows[k])));
    const latestLogs = ids2.length ? await redis(ids2.slice(0, 6).map((id) => ['LINDEX', `vlog:${id}`, 0])) : [];
    const latest = visitors.slice(0, 6).map((v, k) => { let page = '/'; try { const e = JSON.parse(String(latestLogs[k])) as VisitEntry; page = e.pages[e.pages.length - 1] ?? '/'; } catch {} return { ...v, page }; });

    // sign-ups come from Resend (the real lists); join each email to its visitor
    let signups: { name: string; email: string; as: string; kind: 'seat' | 'guest'; at: string; visitor?: Visitor }[] = [];
    const key = env('RESEND_API_KEY');
    if (key) {
      try {
        const [seats, gl] = await Promise.all([seatState(key), guestList(key).catch(() => ({ guests: [] as { email: string; at: string }[] }))]);
        signups = [
          ...seats.flatMap((s) => s.people.map((p) => ({ name: p.name, email: p.email, as: s.label, kind: 'seat' as const, at: p.at }))),
          ...gl.guests.map((g) => ({ name: g.email.split('@')[0], email: g.email, as: 'Guest list', kind: 'guest' as const, at: g.at })),
        ];
        const vids = signups.length ? await redis(signups.map((s) => ['GET', `e:${normEmail(s.email)}`])) : [];
        const known = signups.map((_, k) => vids[k]).filter(validId);
        const rows = known.length ? await redis(known.map((id) => ['HGETALL', `v:${id}`])) : [];
        const map = new Map(known.map((id, k) => [id, toVisitor(id, obj(rows[k]))]));
        signups = signups.map((s, k) => ({ ...s, visitor: validId(vids[k]) ? map.get(vids[k]) : undefined }));
      } catch (e) { console.error('[rsvp/analytics] signups', (e as Error).message); }
    }

    return json({
      on: true, range, now,
      totals: {
        visits: sum(cur, 'visits'), views: sum(cur, 'views'), signups: sum(cur, 'signups'), unique: Number(unique) || 0, returning: Number(returning) || 0,
        prevVisits: sum(before, 'visits'), prevUnique: Number(prevUnique) || 0, onNow: Number(onNow) || 0, visitorsInRange: Number(inRange) || 0,
      },
      chart: chartDays.map((d) => ({ day: d, visits: Number(byDay[d].visits) || 0, signups: Number(byDay[d].signups) || 0 })),
      days: days.map((d) => ({ day: d, visits: Number(byDay[d].visits) || 0, views: Number(byDay[d].views) || 0, returning: Number(byDay[d].returning) || 0, signups: Number(byDay[d].signups) || 0 })),
      sources: merge(src), devices: merge(dev), pages: merge(pg).slice(0, 8),
      latest, visitors, signups,
    });
  } catch (e) {
    console.error('[rsvp/analytics]', (e as Error).message);
    return json({ error: "Couldn't load analytics." }, 502);
  }
};
