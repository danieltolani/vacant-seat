// Seats live in Resend as segments named "Seat A" … "Seat D". A seat is open when its segment exists;
// the people in it are the contacts in that segment (oldest first). Each seat holds SEAT_CAPACITY people (default 10).
// Open a seat from /admin (it creates the segment). Seat A is created automatically the first time.
import { env, resend, resendGet } from './rsvp-otp';

export const SEATS = [
  { id: 'a', label: 'Seat A' }, { id: 'b', label: 'Seat B' },
  { id: 'c', label: 'Seat C' }, { id: 'd', label: 'Seat D' },
];
export const capacity = () => Math.max(1, Number(env('SEAT_CAPACITY')) || 10);

export type Person = { name: string; email: string; at: string };
export type Seat = { id: string; label: string; open: boolean; segment?: string; people: Person[] };

async function segments(key: string): Promise<Record<string, string>> {
  const j = await resendGet('/segments', key);
  const out: Record<string, string> = {};
  for (const s of j.data ?? []) out[String(s.name).trim().toLowerCase()] = s.id;
  return out;
}

export async function openSeat(key: string, id: string) {
  const seat = SEATS.find((s) => s.id === id);
  if (!seat) throw new Error('Unknown seat');
  const segs = await segments(key);
  if (segs[seat.label.toLowerCase()]) return segs[seat.label.toLowerCase()];
  const r = await resend('/segments', key, { name: seat.label });
  if (!r.ok) throw new Error(`Resend create segment → ${r.status} ${await r.text().catch(() => '')}`);
  return (await r.json()).id as string;
}

export async function seatState(key: string): Promise<Seat[]> {
  let segs = await segments(key);
  if (!segs['seat a']) { await openSeat(key, 'a'); segs = await segments(key); }
  const out: Seat[] = [];
  for (const s of SEATS) {                       // one at a time: Resend's rate limit is ~2 requests a second
    const segment = segs[s.label.toLowerCase()];
    if (!segment) { out.push({ ...s, open: false, people: [] }); continue; }
    const j = await resendGet(`/contacts?segment_id=${segment}&limit=100`, key);
    const people: Person[] = (j.data ?? [])
      .filter((c: any) => !c.unsubscribed)
      .map((c: any) => ({ name: c.first_name || 'someone', email: c.email, at: c.created_at }))
      .sort((x: Person, y: Person) => String(x.at).localeCompare(String(y.at)));
    out.push({ ...s, open: true, segment, people });
  }
  return out;
}
