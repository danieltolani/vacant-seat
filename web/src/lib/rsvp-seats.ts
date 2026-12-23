// Seats all share ONE Resend segment, "Seat A": Resend's free plan stops at 3 segments (General, Seat A, Guests), so a
// segment per seat fails from Seat B on. Which seat someone is on is kept in the contact's last name: "Seat B", "Seat C",
// "Seat D"; anything else (or nothing) means Seat A. People are listed oldest first, SEAT_CAPACITY to a seat (default 10).
//
// A seat is open when any of these is true:
//  - it's Seat A
//  - its time in OPENS_AT has come. No cron: the clock is checked on every request, so it opens on the second
//  - someone pressed Open in /admin. That adds a marker contact (seat-c-open@…, unsubscribed, so it's never a person or emailed)
//  - it has a time in OPENS_AT and this is a Vercel preview, so the opening can be tried before it happens
import { env, resend, resendGet, resendPatch } from './rsvp-otp';

export const SEATS = [
  { id: 'a', label: 'Seat A' }, { id: 'b', label: 'Seat B' },
  { id: 'c', label: 'Seat C' }, { id: 'd', label: 'Seat D' },
];
// Lagos is UTC+1 all year
export const OPENS_AT: Record<string, string> = {
  b: '2026-12-23T16:00:00+01:00',
};
export const capacity = () => Math.max(1, Number(env('SEAT_CAPACITY')) || 10);

export type Person = { name: string; email: string; at: string };
export type Seat = { id: string; label: string; open: boolean; opensAt?: string; segment: string; people: Person[] };

const LIST = 'Seat A';
const marker = (id: string) => `seat-${id}-open@onevacantseat.com`;

const timeToOpen = (id: string, now: number) =>
  !!OPENS_AT[id] && (now >= Date.parse(OPENS_AT[id]) || env('VERCEL_ENV') === 'preview');

/** Milliseconds until the next planned opening, or null when nothing is planned */
export function nextOpening(now = Date.now()) {
  const left = Object.values(OPENS_AT).map((t) => Date.parse(t) - now).filter((ms) => ms > 0);
  return left.length ? Math.min(...left) : null;
}

async function listSegment(key: string): Promise<string> {
  const j = await resendGet('/segments', key);
  const hit = (j.data ?? []).find((s: any) => String(s.name).trim().toLowerCase() === LIST.toLowerCase());
  if (hit) return hit.id;
  const r = await resend('/segments', key, { name: LIST });
  if (!r.ok) throw new Error(`Resend create segment → ${r.status} ${await r.text().catch(() => '')}`);
  return (await r.json()).id as string;
}

// Puts a contact on the list. The names are written before they join it, so they never show up on the wrong seat.
async function putOnList(key: string, segment: string, email: string, names: { first_name: string; last_name: string; unsubscribed: boolean }) {
  const made = await resend('/contacts', key, { email, ...names });
  if (!made.ok && made.status !== 409 && made.status !== 422) throw new Error(`Resend create contact → ${made.status} ${await made.text().catch(() => '')}`);
  const path = `/contacts/${encodeURIComponent(email)}`;
  const named = await resendPatch(path, key, names);   // they may already be a contact (a guest, or someone who cancelled)
  if (!named.ok) throw new Error(`Resend update contact → ${named.status} ${await named.text().catch(() => '')}`);
  const joined = await resend(`${path}/segments/${segment}`, key, {});
  if (!joined.ok) throw new Error(`Resend add to segment → ${joined.status} ${await joined.text().catch(() => '')}`);
}

export const addPerson = (key: string, seat: Seat, email: string, name: string) =>
  putOnList(key, seat.segment, email, { first_name: name, last_name: seat.label, unsubscribed: false });

export async function openSeat(key: string, id: string) {
  if (!SEATS.some((s) => s.id === id)) throw new Error('Unknown seat');
  if (id === 'a' || timeToOpen(id, Date.now())) return;
  await putOnList(key, await listSegment(key), marker(id), { first_name: 'Open', last_name: 'Marker', unsubscribed: true });
}

export async function seatState(key: string): Promise<Seat[]> {
  const segment = await listSegment(key);
  const all: any[] = [];
  for (let after = '', i = 0; i < 10; i++) {             // Resend pages 100 at a time
    const j = await resendGet(`/contacts?segment_id=${segment}&limit=100${after ? `&after=${after}` : ''}`, key);
    const page = j.data ?? [];
    all.push(...page);
    if (!j.has_more || !page.length) break;
    after = page[page.length - 1].id;
  }
  const markers = new Set(SEATS.map((s) => marker(s.id)));
  const opened = new Set(all.map((c) => String(c.email).toLowerCase()).filter((e) => markers.has(e)));
  const seatOf = (c: any) => SEATS.find((s) => s.label === String(c.last_name ?? '').trim())?.id ?? 'a';
  const contacts = all.filter((c) => !c.unsubscribed && !markers.has(String(c.email).toLowerCase()));
  const now = Date.now();
  return SEATS.map((s) => ({
    ...s, segment, opensAt: OPENS_AT[s.id],
    open: s.id === 'a' || timeToOpen(s.id, now) || opened.has(marker(s.id)),
    people: contacts.filter((c) => seatOf(c) === s.id)
      .map((c) => ({ name: c.first_name || 'someone', email: c.email, at: c.created_at }))
      .sort((x: Person, y: Person) => String(x.at).localeCompare(String(y.at))),
  }));
}
