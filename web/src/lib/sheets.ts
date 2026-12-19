// Appends rows to the team's private Google Sheet, using a Google service account (no npm package).
// Tabs (create them once, with these exact names): RSVPs, Guests, Cancellations, Allergies, Unsubscribes.
// Env vars:
//   GOOGLE_SHEET_ID                 the long id in the sheet's URL (docs.google.com/spreadsheets/d/<id>/edit)
//   GOOGLE_SERVICE_ACCOUNT_EMAIL    xxx@yyy.iam.gserviceaccount.com (share the sheet with it as Editor)
//   GOOGLE_PRIVATE_KEY              the service account's private key (the -----BEGIN PRIVATE KEY----- block; \n is fine)
// If any are missing, logging is skipped and the rest still works.
import { env } from './rsvp-otp';

const b64u = (b: ArrayBuffer | Uint8Array | string) => Buffer.from(typeof b === 'string' ? b : (b as Uint8Array)).toString('base64url');

let token: { value: string; exp: number } | null = null;

async function accessToken(email: string, pem: string) {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const der = Buffer.from(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), 'base64');
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  });
  if (!r.ok) throw new Error(`Google token → ${r.status} ${await r.text().catch(() => '')}`);
  const j = await r.json();
  token = { value: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return token.value;
}

export const lagosNow = () => new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' });

/** Adds one row to a tab. Never throws: a logging failure must not break an RSVP. Returns true if written. */
export async function logRow(tab: 'RSVPs' | 'Guests' | 'Cancellations' | 'Allergies' | 'Unsubscribes', row: (string | number)[]) {
  const id = env('GOOGLE_SHEET_ID'), email = env('GOOGLE_SERVICE_ACCOUNT_EMAIL'), pem = env('GOOGLE_PRIVATE_KEY');
  if (!id || !email || !pem) return false;
  try {
    const t = await accessToken(email, pem);
    const range = encodeURIComponent(`${tab}!A1`);
    const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: JSON.stringify({ values: [row.map(String)] }),
    });
    if (!r.ok) { console.error('[sheets]', tab, r.status, await r.text().catch(() => '')); return false; }
    return true;
  } catch (e) { console.error('[sheets]', tab, (e as Error).message); return false; }
}

export const sheetUrl = () => (env('GOOGLE_SHEET_ID') ? `https://docs.google.com/spreadsheets/d/${env('GOOGLE_SHEET_ID')}/edit` : '');
