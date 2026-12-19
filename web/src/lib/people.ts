// Who is who, without a database. Every person gets a token: an HMAC of their mailbox. It goes in their links
// (cancel, allergy form, live seat row, unsubscribe). It can't be guessed and doesn't show the email address.
// To find the person, we look through the seat lists and the guest list and match the token.
import { env, mailboxKey, resend, resendGet } from './rsvp-otp';
import { capacity, seatState, type Seat } from './rsvp-seats';

const enc = new TextEncoder();
export const secret = () => env('TOKEN_SECRET') || env('RESEND_API_KEY') || '';

export async function personToken(email: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(`person|${mailboxKey(email)}`));
  return Buffer.from(sig).toString('base64url').slice(0, 26);
}

// Seats change at most every few seconds; keep one copy for 20 s so a burst of image loads
// doesn't run into Resend's rate limit (about 2 requests a second).
let cache: { at: number; p: Promise<Seat[]> } | null = null;
export function seatsCached(key: string, maxAgeMs = 20_000) {
  if (!cache || Date.now() - cache.at > maxAgeMs) {
    const p = seatState(key);
    cache = { at: Date.now(), p };
    p.catch(() => { if (cache?.p === p) cache = null; });
  }
  return cache.p;
}
export const dropSeatCache = () => { cache = null; };

export type Participant = { kind: 'participant'; name: string; email: string; seat: Seat; number: number; ticket: string };
export type Guest = { kind: 'guest'; email: string; number: number; ticket: string; segment: string };

export const participantTicket = (seat: Seat, number: number, name: string) =>
  `${seat.label.slice(-1)}${String(number).padStart(2, '0')}-${name.toUpperCase()}`;
export const guestTicket = (number: number) => `G${String(number).padStart(4, '0')}`;

export async function findParticipant(key: string, token: string, fresh = false): Promise<Participant | null> {
  if (!token) return null;
  const seats = fresh ? await seatState(key) : await seatsCached(key);
  for (const seat of seats) {
    for (const [i, p] of seat.people.slice(0, capacity()).entries()) {
      if ((await personToken(p.email)) === token) {
        return { kind: 'participant', name: p.name, email: p.email, seat, number: i + 1, ticket: participantTicket(seat, i + 1, p.name) };
      }
    }
  }
  return null;
}

export const GUEST_SEGMENT = 'Guests';
export async function guestSegment(key: string): Promise<string> {
  const j = await resendGet('/segments', key);
  const hit = (j.data ?? []).find((s: any) => String(s.name).trim().toLowerCase() === GUEST_SEGMENT.toLowerCase());
  if (hit) return hit.id;
  const r = await resend('/segments', key, { name: GUEST_SEGMENT });
  if (!r.ok) throw new Error(`Resend create segment → ${r.status} ${await r.text().catch(() => '')}`);
  return (await r.json()).id as string;
}

export async function guestList(key: string): Promise<{ segment: string; guests: { email: string; at: string }[] }> {
  const segment = await guestSegment(key);
  const all: any[] = [];
  for (let after = '', i = 0; i < 50; i++) {             // Resend pages 100 at a time
    const j = await resendGet(`/contacts?segment_id=${segment}&limit=100${after ? `&after=${after}` : ''}`, key);
    const page = j.data ?? [];
    all.push(...page);
    if (!j.has_more || !page.length) break;
    after = page[page.length - 1].id;
  }
  const guests = all
    .filter((c: any) => !c.unsubscribed)
    .map((c: any) => ({ email: String(c.email), at: String(c.created_at) }))
    .sort((a: any, b: any) => a.at.localeCompare(b.at));
  return { segment, guests };
}

export async function findGuest(key: string, token: string): Promise<Guest | null> {
  if (!token) return null;
  const { segment, guests } = await guestList(key);
  for (const [i, g] of guests.entries()) {
    if ((await personToken(g.email)) === token) return { kind: 'guest', email: g.email, number: i + 1, ticket: guestTicket(i + 1), segment };
  }
  return null;
}

// Resend: DELETE and PATCH helpers (rsvp-otp has POST and GET).
export async function resendSend(method: 'DELETE' | 'PATCH', path: string, key: string, body?: unknown) {
  return fetch(`${env('RESEND_API_BASE') || 'https://api.resend.com'}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
