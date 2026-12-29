// The livestream: who asked to watch online, and the links behind onevacantseat.com/live.
// Both are kept in the same small database as the visit counts (Upstash Redis, see lib/visits.ts for its env vars):
//   live:links     the platforms shown on /live, saved from /admin → Livestream, so adding one needs no deploy
//   live:watchers  emails of people on the guest list who picked "Join livestream". Everyone else on the list is coming in
//                  person. (Not kept in the Resend contact: its last name says which seat someone is on.)
import { analyticsOn, redis } from './visits';

export type LiveLink = { name: string; url: string };
export const MAX_LINKS = 8;
const LINKS_KEY = 'live:links', WATCHERS = 'live:watchers';
const norm = (e: string) => e.trim().toLowerCase();

export const liveOn = analyticsOn;

export async function getLinks(): Promise<LiveLink[]> {
  if (!liveOn()) return [];
  // redis() gives null when a command fails, so EXISTS tells "nothing saved yet" apart from "couldn't read it"
  const [has, raw] = await redis([['EXISTS', LINKS_KEY], ['GET', LINKS_KEY]]);
  if (typeof has !== 'number' || (has && raw === null)) throw new Error('Redis: could not read the links');
  try { return clean(JSON.parse(String(raw ?? '[]'))).links; } catch { return []; }
}

// the last links this server read, so /live keeps working if the database has a bad moment
let lastGood: LiveLink[] | null = null;
export async function linksForPage(): Promise<LiveLink[] | null> {
  try { return (lastGood = await getLinks()); }
  catch (e) { console.error('[live]', (e as Error).message); return lastGood; }
}

/** Keeps rows that have a link. Only https links get through, so nothing else can end up on a button. */
export function clean(input: unknown): { links: LiveLink[]; bad: string[] } {
  const links: LiveLink[] = [], bad: string[] = [];
  for (const x of Array.isArray(input) ? input.slice(0, MAX_LINKS) : []) {
    const name = String(x?.name ?? '').trim().slice(0, 24), typed = String(x?.url ?? '').trim();
    if (!typed) continue;
    let url: URL | null = null;
    try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`); } catch {}
    if (!name || !url || url.protocol !== 'https:' || !url.hostname.includes('.') || url.username) { bad.push(name || typed.slice(0, 40)); continue; }
    links.push({ name, url: url.href });
  }
  return { links, bad };
}

export async function saveLinks(links: LiveLink[]) {
  const [saved] = await redis([['SET', LINKS_KEY, JSON.stringify(links)]]);
  if (saved !== 'OK') throw new Error('Redis SET failed');
}

export async function watchers(): Promise<Set<string>> {
  if (!liveOn()) return new Set();
  const [list] = await redis([['SMEMBERS', WATCHERS]]);
  if (!Array.isArray(list)) throw new Error('Redis: could not read who is watching online');
  return new Set(list.map(String));
}

/** Notes how someone is watching. Returns true if that changed anything. */
export async function setWatching(email: string, online: boolean): Promise<boolean> {
  if (!liveOn()) { if (online) throw new Error('Redis is not set up'); return false; }
  const [n] = await redis([[online ? 'SADD' : 'SREM', WATCHERS, norm(email)]]);
  if (typeof n !== 'number') throw new Error('Redis watcher update failed');
  return n === 1;
}

/** True the first time in a day, so tapping the form again and again can't keep emailing someone. */
export async function firstToday(email: string) {
  const [r] = await redis([['SET', `live:mailed:${norm(email)}`, 1, 'NX', 'EX', 86400]]);
  return r === 'OK';
}
