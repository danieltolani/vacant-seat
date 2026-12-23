// Email codes for the RSVP form, sent with Resend (https://resend.com) over its REST API (no extra npm package).
// No database: the server signs (email + expiry + code) with RESEND_API_KEY and hands the signature back as a token;
// to check a code it signs again and compares. Codes last 15 minutes.
//
// Env vars (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY     required — from resend.com → API Keys
//   RESEND_FROM        optional — sender, default "Vacant Seat <seat@onevacantseat.com>" (domain must be verified in Resend)
//   RSVP_NOTIFY_TO     optional — inbox that gets one email per reservation, default onevacantseat@gmail.com
//   RESEND_SEGMENT_ID  optional — Resend segment that reservations are added to as contacts (needs a Full access key)

const enc = new TextEncoder();
export const CODE_TTL_MS = 15 * 60 * 1000;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const env = (k: string): string | undefined =>
  (typeof process !== 'undefined' ? process.env[k] : undefined) ?? ((import.meta.env ?? {}) as Record<string, string | undefined>)[k];

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const b64u = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as Uint8Array).toString('base64url');

async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

export const normEmail = (e: unknown) => String(e ?? '').trim().toLowerCase();

export function newCode() {
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
}

export async function signCode(email: string, code: string, key: string) {
  const payload = `${email}|${Date.now() + CODE_TTL_MS}`;
  return `${b64u(enc.encode(payload))}.${await hmac(key, `${payload}|${code}`)}`;
}

export async function checkCode(email: string, code: string, token: string, key: string) {
  const [p, sig] = String(token ?? '').split('.');
  if (!p || !sig) return false;
  const payload = Buffer.from(p, 'base64url').toString();
  const [e, exp] = payload.split('|');
  if (e !== email || !(Number(exp) > Date.now())) return false;
  const want = await hmac(key, `${payload}|${String(code ?? '').trim()}`);
  if (want.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

// Resend allows ~2 requests a second per account: wait and retry when it answers 429.
export async function call(url: string, init: RequestInit, tries = 4): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, init);
    if (r.status !== 429 || i >= tries - 1) return r;
    const wait = Number(r.headers.get('retry-after')) * 1000 || 700 * (i + 1);
    await new Promise((res) => setTimeout(res, wait));
  }
}

export async function resend(path: string, key: string, body: unknown) {
  return call(`${env("RESEND_API_BASE") || "https://api.resend.com"}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function resendPatch(path: string, key: string, body: unknown) {
  return call(`${env("RESEND_API_BASE") || "https://api.resend.com"}${path}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function resendGet(path: string, key: string) {
  const r = await call(`${env("RESEND_API_BASE") || "https://api.resend.com"}${path}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`Resend GET ${path} → ${r.status} ${await r.text().catch(() => '')}`);
  return r.json();
}

// One mailbox, one seat, for every email address. Case never matters, a "+tag" never makes a new person
// (ada+x@anything.com is ada@anything.com), and for Gmail dots don't count either (t.unde@gmail.com is tunde@gmail.com).
// This key is only for spotting repeats; emails still go to the address typed.
export function mailboxKey(email: string) {
  const e = String(email ?? '').trim().toLowerCase(), at = e.lastIndexOf('@');
  if (at < 1) return e;
  let user = e.slice(0, at), domain = e.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  user = user.split('+')[0] || user;
  if (domain === 'gmail.com') user = user.replace(/\./g, '');
  return `${user}@${domain}`;
}
